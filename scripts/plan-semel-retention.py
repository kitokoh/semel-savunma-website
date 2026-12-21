#!/usr/bin/env python3
"""Read-only SEMEL release/APK inventory. It cannot delete or change anything."""
from __future__ import annotations

import argparse
from contextlib import ExitStack
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import sys
import time
from zipfile import BadZipFile, ZipFile

ROOT = "/opt/semel"
SHA = re.compile(r"[0-9a-f]{40}")
DIGEST = re.compile(r"[0-9a-f]{64}")
APK = re.compile(r"([0-9a-f]{40})(-client)?\.apk")
DIR_FLAGS = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW
READ_FLAGS = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
REF_TYPES = ("running", "stopped", "candidate", "rollback")
INTERRUPTED_APK = ("latest.apk.next", "latest-client.apk.next", "latest.apk.restore", "latest-client.apk.restore")
SENSITIVE_NAMES = {"db", "postgres_data", "backups", "logs", "mail", "vmail", "downloads"}
MAX_APK_BYTES = 512 * 1024**2
MAX_SCAN_ENTRIES = 100_000
MAX_FALLBACK_CHECKS = 3


class Blocked(ValueError):
    """A constrained, non-sensitive reason code for safe reporting."""


def need(test, reason):
    if not test:
        raise Blocked(reason)


def exact(value, keys):
    need(isinstance(value, dict) and set(value) == set(keys.split()), "invalid_evidence_fields")
    return value


def commit(value):
    need(isinstance(value, str) and SHA.fullmatch(value), "invalid_release_sha")
    return value


def digest(value):
    need(isinstance(value, str) and DIGEST.fullmatch(value), "invalid_recovery_digest")
    return value


def utc(value):
    need(isinstance(value, str) and re.fullmatch(
        r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z", value), "invalid_evidence_utc")
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise Blocked("invalid_evidence_utc") from exc


def optional_digest(value):
    return None if value is None else digest(value)


def checked_evidence(value, now):
    e = exact(value, "schema captured_at deployment_idle complete health references release_receipts apk_receipts")
    need(type(e["schema"]) is int and e["schema"] == 1, "unsupported_evidence_schema")
    captured = utc(e["captured_at"])
    need(now - timedelta(minutes=5) <= captured <= now + timedelta(seconds=5), "stale_or_future_evidence")
    need(e["deployment_idle"] is True, "deployment_not_confirmed_idle")
    need(isinstance(e["complete"], list) and sorted(e["complete"], key=str) ==
         ["containers", "deploys", "rollback", "staged"], "incomplete_reference_inventory")
    health = exact(e["health"], "active_release_sha db_status retained_apk_sha")
    need(health["db_status"] == "ok", "database_health_not_ok")
    commit(health["active_release_sha"])
    commit(health["retained_apk_sha"])
    for refs in exact(e["references"], "running stopped candidate rollback").values():
        need(isinstance(refs, list) and len(refs) <= 2000 and all(
            isinstance(ref, str) and 1 <= len(ref) <= 512 for ref in refs), "invalid_reference_inventory")

    releases = e["release_receipts"]
    apks = e["apk_receipts"]
    for receipts in (releases, apks):
        need(isinstance(receipts, dict) and len(receipts) <= 1500, "invalid_receipt_inventory")
    for sha, receipt in releases.items():
        commit(sha)
        exact(receipt, "healthy_at apk_sha source_sha256 restored_source_sha256 restored_commit")
        need(utc(receipt["healthy_at"]) <= captured, "future_release_receipt")
        commit(receipt["apk_sha"])
        optional_digest(receipt["source_sha256"])
        optional_digest(receipt["restored_source_sha256"])
        if receipt["restored_commit"] is not None:
            commit(receipt["restored_commit"])
    for sha, receipt in apks.items():
        commit(sha)
        exact(receipt, "verified_at stock_sha256 client_sha256 recovered_stock_sha256 recovered_client_sha256")
        need(utc(receipt["verified_at"]) <= captured, "future_apk_receipt")
        digest(receipt["stock_sha256"])
        digest(receipt["client_sha256"])
        optional_digest(receipt["recovered_stock_sha256"])
        optional_digest(receipt["recovered_client_sha256"])
    return e


def metadata(st):
    return (st.st_dev, st.st_ino, st.st_mode, st.st_nlink, st.st_size, st.st_blocks, st.st_mtime_ns, st.st_ctime_ns)


def nofollow_dir(stack, path):
    need(path.is_absolute() and ".." not in path.parts, "invalid_local_root")
    fd = os.open("/", DIR_FLAGS)
    stack.callback(os.close, fd)
    for part in path.parts[1:]:
        fd = os.open(part, DIR_FLAGS, dir_fd=fd)
        stack.callback(os.close, fd)
    return fd


def subdir(stack, parent, name):
    fd = os.open(name, DIR_FLAGS, dir_fd=parent)
    stack.callback(os.close, fd)
    return fd


def has_name(fd, name):
    try:
        os.stat(name, dir_fd=fd, follow_symlinks=False)
        return True
    except FileNotFoundError:
        return False


def readlink(fd, name):
    try:
        need(stat.S_ISLNK(os.stat(name, dir_fd=fd, follow_symlinks=False).st_mode), "expected_symlink")
        return os.readlink(name, dir_fd=fd)
    except FileNotFoundError as exc:
        raise Blocked("missing_active_symlink") from exc


def mount_paths(root):
    # Same-filesystem binds cannot be found by comparing st_dev alone.
    prefixes = [str(root / "releases"), str(root / "downloads"), str(root / "current")]
    mounts = set()
    try:
        with open("/proc/self/mountinfo", encoding="utf-8") as stream:
            for line in stream:
                fields = line.split()
                need(len(fields) >= 6 and "-" in fields, "invalid_local_mount_inventory")
                mount = re.sub(r"\\([0-7]{3})", lambda m: chr(int(m[1], 8)), fields[4])
                if any(mount == prefix or mount.startswith(prefix + "/") for prefix in prefixes):
                    mounts.add(mount)
    except OSError as exc:
        raise Blocked("local_mount_inventory_unavailable") from exc
    return mounts


def regular(st):
    return stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and st.st_size > 0


def expected_source_layout(release_fd, release_path, mounts):
    # The existing transfer gate expects these two files before accepting its
    # source archive. A SHA-named empty/partial directory is not a release.
    if str(release_path / "scripts") in mounts or any(
        str(release_path / known) in mounts for known in ("docker-compose.production.yml", "scripts/rollout.sh")
    ):
        return False
    try:
        compose = os.stat("docker-compose.production.yml", dir_fd=release_fd, follow_symlinks=False)
        with ExitStack() as stack:
            scripts_fd = subdir(stack, release_fd, "scripts")
            rollout = os.stat("rollout.sh", dir_fd=scripts_fd, follow_symlinks=False)
        return regular(compose) and regular(rollout)
    except OSError:
        return False


def inventory(root):
    fingerprint = hashlib.sha256()
    mounts = mount_paths(root)
    count = 0

    def stamp(path, st, target=None):
        nonlocal count
        count += 1
        need(count <= MAX_SCAN_ENTRIES, "local_inventory_limit")
        fingerprint.update(repr((path, metadata(st), target)).encode("utf-8", "backslashreplace"))

    def scan_release(fd, path, dev, depth=0):
        need(depth <= 60, "local_path_depth_limit")
        directory = os.fstat(fd)
        stamp(str(path), directory)
        allocated = directory.st_blocks * 512
        apparent = 0
        risky = False
        for entry_name in sorted(os.listdir(fd)):
            child = path / entry_name
            st = os.stat(entry_name, dir_fd=fd, follow_symlinks=False)
            stamp(str(child), st)
            blocked = str(child) in mounts or st.st_dev != dev or (
                entry_name.startswith(".env") and not entry_name.endswith(".example")
            ) or (depth == 0 and entry_name in SENSITIVE_NAMES)
            if blocked:
                risky = True
                continue
            if stat.S_ISDIR(st.st_mode):
                parent_entry = os.open(entry_name, DIR_FLAGS, dir_fd=fd)
                try:
                    need(metadata(os.fstat(parent_entry)) == metadata(st), "release_changed_during_scan")
                    aa, ll, sub_risky = scan_release(parent_entry, child, dev, depth + 1)
                finally:
                    os.close(parent_entry)
                allocated += aa
                apparent += ll
                risky = risky or sub_risky
            elif stat.S_ISREG(st.st_mode) and st.st_nlink == 1:
                allocated += st.st_blocks * 512
                apparent += st.st_size
            else:
                risky = True
        need(metadata(os.fstat(fd)) == metadata(directory), "release_changed_during_scan")
        return allocated, apparent, risky

    with ExitStack() as stack:
        root_fd = nofollow_dir(stack, root)
        release_fd = subdir(stack, root_fd, "releases")
        downloads_fd = subdir(stack, root_fd, "downloads")
        mobile_fd = subdir(stack, downloads_fd, "mobile")
        history_fd = subdir(stack, mobile_fd, "releases")
        for label, fd in (("root", root_fd), ("release-root", release_fd), ("downloads", downloads_fd),
                          ("mobile-root", mobile_fd), ("apk-history", history_fd)):
            stamp(label, os.fstat(fd))
        need(not any(str(path) in mounts for path in [
            root / "releases", root / "downloads", root / "downloads/mobile", root / "downloads/mobile/releases",
            root / "current",
        ]), "unexpected_mount_at_owned_root")
        need(not has_name(root_fd, "current.next"), "release_switch_or_transfer_present")
        need(not any(has_name(mobile_fd, name) for name in INTERRUPTED_APK), "apk_switch_or_restore_present")
        current, stock, client = (readlink(root_fd, "current"), readlink(mobile_fd, "latest.apk"),
                                  readlink(mobile_fd, "latest-client.apk"))
        for fd, name, link in ((root_fd, "current", current), (mobile_fd, "latest.apk", stock),
                               (mobile_fd, "latest-client.apk", client)):
            stamp(name, os.stat(name, dir_fd=fd, follow_symlinks=False), link)
        web = re.fullmatch(r"/opt/semel/releases/([0-9a-f]{40})", current)
        apk = re.fullmatch(r"releases/([0-9a-f]{40})\.apk", stock)
        need(web and apk and client == f"releases/{apk[1]}-client.apk", "invalid_active_targets")
        ignored = {"web_entries": 0, "apk_entries": 0}
        releases = {}
        pairs = {}
        for name in sorted(os.listdir(release_fd)):
            need(not re.fullmatch(r"[0-9a-f]{40}\.tar\.gz", name), "release_switch_or_transfer_present")
            st = os.stat(name, dir_fd=release_fd, follow_symlinks=False)
            stamp("release-entry:" + name, st)
            if not SHA.fullmatch(name):
                ignored["web_entries"] += 1
                continue
            if str(root / "releases" / name) in mounts or st.st_dev != os.fstat(release_fd).st_dev:
                releases[name] = {"allocated_bytes": 0, "apparent_bytes": 0, "unsafe_tree": True}
                continue
            need(stat.S_ISDIR(st.st_mode), "invalid_versioned_release_entry")
            with ExitStack() as nested:
                fd = subdir(nested, release_fd, name)
                need(metadata(os.fstat(fd)) == metadata(st), "release_changed_during_scan")
                release_path = root / "releases" / name
                a, size, risky = scan_release(fd, release_path, st.st_dev)
                releases[name] = {"allocated_bytes": a, "apparent_bytes": size,
                                  "unsafe_tree": risky or not expected_source_layout(fd, release_path, mounts)}
        for name in sorted(os.listdir(history_fd)):
            st = os.stat(name, dir_fd=history_fd, follow_symlinks=False)
            stamp("apk-entry:" + name, st)
            match = APK.fullmatch(name)
            if not match:
                ignored["apk_entries"] += 1
                continue
            is_regular = regular(st) and st.st_dev == os.fstat(history_fd).st_dev and \
                str(root / "downloads/mobile/releases" / name) not in mounts
            item = {"allocated_bytes": st.st_blocks * 512, "apparent_bytes": st.st_size,
                    "regular": is_regular, "stat": metadata(st)}
            pairs.setdefault(match[1], {})["client" if match[2] else "stock"] = item
        need(web[1] in releases and not releases[web[1]]["unsafe_tree"], "current_release_missing_or_unsafe")
        fingerprint.update(repr(sorted(mounts)).encode("utf-8", "backslashreplace"))
        return web[1], apk[1], releases, pairs, ignored, fingerprint.hexdigest()


def verified_pair(root, sha, files, receipt):
    if receipt is None or set(files) != {"stock", "client"}:
        return False
    with ExitStack() as stack:
        fd = nofollow_dir(stack, root / "downloads/mobile/releases")
        for flavor, actual in files.items():
            if not actual["regular"] or actual["apparent_bytes"] > MAX_APK_BYTES:
                return False
            name = sha + ("-client" if flavor == "client" else "") + ".apk"
            descriptor = os.open(name, READ_FLAGS, dir_fd=fd)
            with os.fdopen(descriptor, "rb") as file:
                need(metadata(os.fstat(file.fileno())) == actual["stat"], "apk_changed_during_verification")
                computed = hashlib.sha256()
                for chunk in iter(lambda: file.read(1024 * 1024), b""):
                    computed.update(chunk)
                if computed.hexdigest() != receipt[flavor + "_sha256"]:
                    return False
                file.seek(0)
                try:
                    with ZipFile(file) as apk:
                        names = apk.namelist()
                        if not {"AndroidManifest.xml", "classes.dex"}.issubset(names) or len(names) > 20_000 or \
                                len(set(names)) != len(names) or sum(entry.file_size for entry in apk.infolist()) > 1024**3 or apk.testzip():
                            return False
                except (BadZipFile, RuntimeError, NotImplementedError, ValueError):
                    return False
                need(metadata(os.fstat(file.fileno())) == actual["stat"], "apk_changed_during_verification")
    return True


def add_references(paths, current, active_apk, releases, pairs, release_keeps, apk_keeps):
    for kind, entries in paths.items():
        for raw in entries:
            path = PurePosixPath(raw)
            need(path.is_absolute() and path.as_posix() == raw and ".." not in path.parts
                 and not any(ord(char) < 32 for char in raw), "invalid_reference_path")
            root = PurePosixPath(ROOT)
            need(path.is_relative_to(root), "reference_outside_semel_owned_scope")
            parts = path.relative_to(root).parts
            if parts and parts[0] == "current":
                release_keeps[current].add(kind)
            elif parts == ("releases",):
                for reasons in release_keeps.values():
                    reasons.add(kind + "_whole_web_mount")
            elif len(parts) >= 2 and parts[0] == "releases" and parts[1] in releases:
                release_keeps[parts[1]].add(kind)
            elif parts in (("downloads", "mobile"), ("downloads", "mobile", "releases")):
                for reasons in apk_keeps.values():
                    reasons.add(kind + "_whole_apk_mount")
            elif parts in (("downloads", "mobile", "latest.apk"), ("downloads", "mobile", "latest-client.apk")):
                apk_keeps[active_apk].add(kind)
            elif len(parts) == 4 and parts[:3] == ("downloads", "mobile", "releases"):
                match = APK.fullmatch(parts[3])
                need(match and match[1] in pairs and
                     ("client" if match[2] else "stock") in pairs[match[1]], "unknown_rollback_or_bind_reference")
                apk_keeps[match[1]].add(kind)
            else:
                raise Blocked("unknown_rollback_or_bind_reference")


def plan(root, evidence, now=None):
    started = time.monotonic()
    now = now or datetime.now(timezone.utc)
    e = checked_evidence(evidence, now)
    current, active_apk, releases, pairs, ignored, snapshot = inventory(root)
    need(current == e["health"]["active_release_sha"], "active_release_health_mismatch")
    need(active_apk == e["health"]["retained_apk_sha"], "retained_apk_revision_mismatch")
    releases_proof, apk_proof = e["release_receipts"], e["apk_receipts"]
    current_receipt = releases_proof.get(current)
    need(not current_receipt or current_receipt["apk_sha"] == active_apk, "active_release_receipt_mismatch")
    current_files = pairs.get(active_apk, {})
    need(verified_pair(root, active_apk, current_files, apk_proof.get(active_apk)), "latest_pair_unverified")
    release_keeps = {sha: set() for sha in releases}
    # Owner instruction: keep ALL versioned historical APK files on the VDS.
    # Even independently recoverable old binaries are never review candidates.
    apk_keeps = {sha: {"owner_hold_all_apk_history"} for sha in pairs}
    release_keeps[current].add("current")
    apk_keeps[active_apk].add("latest_active_pair")
    add_references(e["references"], current, active_apk, releases, pairs, release_keeps, apk_keeps)
    healthy = sorted((utc(receipt["healthy_at"]), sha) for sha, receipt in releases_proof.items()
                     if sha != current and sha in releases and not releases[sha]["unsafe_tree"])
    # Protect ties too: timestamps cannot establish which tied release was last.
    if healthy:
        cutoff = healthy[-min(2, len(healthy))][0]
        for when, sha in healthy:
            if when >= cutoff:
                release_keeps[sha].add("prior_verified_healthy")

    apk_unknown_rollback = False
    for sha, reasons in release_keeps.items():
        if not reasons or sha == current:
            continue
        receipt = releases_proof.get(sha)
        if not receipt or receipt["apk_sha"] not in pairs:
            apk_unknown_rollback = True
        else:
            apk_keeps[receipt["apk_sha"]].add("referenced_by_protected_web_release")

    verified = {active_apk}
    # Historical binaries are retained regardless. Check only up to three
    # recent receipted alternatives for an informational fallback marker.
    alternatives = sorted(((utc(receipt["verified_at"]), sha)
                           for sha, receipt in apk_proof.items()
                           if sha in pairs and sha != active_apk), reverse=True)
    fallback_available = False
    for when, sha in alternatives[:MAX_FALLBACK_CHECKS]:
        if verified_pair(root, sha, pairs[sha], apk_proof[sha]):
            verified.add(sha)
            apk_keeps[sha].add("verified_fallback_pair")
            fallback_available = True
            break
    if any(reasons - {"owner_hold_all_apk_history"} and sha not in verified
           for sha, reasons in apk_keeps.items()):
        apk_unknown_rollback = True

    records = []

    def append(kind, sha, allocated, apparent, blockers):
        records.append({
            "kind": kind, "sha": sha, "allocated_bytes": allocated, "apparent_bytes": apparent,
            "decision": "keep" if blockers else "review_only", "reasons": sorted(blockers),
        })

    for sha, item in sorted(releases.items()):
        if item["unsafe_tree"]:
            release_keeps[sha].add("unsafe_layout_nested_mount_link_or_sensitive_path")
        receipt = releases_proof.get(sha)
        if not receipt or not receipt["source_sha256"] or receipt["source_sha256"] != receipt["restored_source_sha256"] \
                or receipt["restored_commit"] != sha:
            release_keeps[sha].add("source_recovery_not_proven")
        paired_proof = apk_proof.get(receipt["apk_sha"]) if receipt else None
        if not paired_proof or any(paired_proof[flavor + "_sha256"] != paired_proof["recovered_" + flavor + "_sha256"]
                                   for flavor in ("stock", "client")):
            release_keeps[sha].add("associated_apk_recovery_not_proven")
        if len(healthy) < 2:
            release_keeps[sha].add("fewer_than_two_prior_verified_healthy_releases")
        append("web_release", sha, item["allocated_bytes"], item["apparent_bytes"], release_keeps[sha])

    for sha, files in sorted(pairs.items()):
        receipt = apk_proof.get(sha)
        if sha not in verified:
            apk_keeps[sha].add("no_independent_pair_verification_in_this_plan")
        if not receipt or any(receipt[x + "_sha256"] != receipt["recovered_" + x + "_sha256"] for x in ("stock", "client")):
            apk_keeps[sha].add("binary_recovery_not_proven")
        if not fallback_available:
            apk_keeps[sha].add("no_verified_fallback_identified")
        if apk_unknown_rollback:
            apk_keeps[sha].add("unverified_protected_rollback_apk")
        append("apk_pair", sha, sum(file["allocated_bytes"] for file in files.values()),
               sum(file["apparent_bytes"] for file in files.values()), apk_keeps[sha])

    need(inventory(root)[-1] == snapshot, "filesystem_changed_during_planning")
    observed_end = now + timedelta(seconds=time.monotonic() - started)
    need(observed_end - utc(e["captured_at"]) <= timedelta(minutes=5), "evidence_expired_during_planning")
    return {
        "mode": "read_only", "status": "review_only", "scope": ROOT, "current_release": current,
        "latest_apk_pair": active_apk, "unmanaged_entries_kept": ignored, "entries": records,
        "estimated_allocated_bytes_for_review": sum(item["allocated_bytes"] for item in records if item["decision"] == "review_only"),
        "apply_supported": False,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path, help="explicit local root or disposable fixture")
    args = parser.parse_args()
    try:
        raw = sys.stdin.buffer.read(262145)
        need(0 < len(raw) <= 262144, "invalid_evidence_size")

        def no_duplicates(items):
            result = dict(items)
            need(len(result) == len(items), "duplicate_evidence_fields")
            return result

        result = plan(args.root, json.loads(raw, object_pairs_hook=no_duplicates))
    except Blocked as exc:
        print(json.dumps({"mode": "read_only", "status": "blocked", "reason": str(exc), "apply_supported": False}))
        return 2
    except (OSError, RuntimeError, ValueError, OverflowError):
        print(json.dumps({"mode": "read_only", "status": "blocked", "reason": "unreadable_or_invalid_local_snapshot",
                          "apply_supported": False}))
        return 2
    print(json.dumps(result, ensure_ascii=True, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
