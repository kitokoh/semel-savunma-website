"""Bounded recovery of verified obsolete SEMEL images and release sources.

Run by the production workflow over SSH. No Docker prune or database/data
volume cleanup. Only release directories outside the active release and two
verified fallbacks can be considered, after mount and container-reference checks.
"""
import base64
import datetime as dt
import fcntl
import hashlib
import json
import stat
import tarfile
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time


SHA = re.compile("[0-9a-f]{40}")
IMAGE = re.compile("sha256:[0-9a-f]{64}")
TAG = re.compile(r"v\d{4}\.\d{2}\.\d{2}-[1-9]\d*")
ROOT = Path("/opt/semel")
GOAL = 8192
LIMIT = 5
RELEASE_LIMIT = 16


def require(condition):
    if not condition:
        raise RuntimeError("Unavailable")


def command(*args):
    return subprocess.check_output(args, timeout=30, text=True,
                                   stderr=subprocess.DEVNULL).strip()


def docker(*args):
    return command("docker", "--host", "unix:///var/run/docker.sock", *args)


def candidate(image, used, approved, now, receipts=None):
    ident = image["Id"]
    if not IMAGE.fullmatch(ident) or ident in used or image.get("RepoTags"):
        return None
    config = image["Config"]
    record = (receipts or {}).get(ident)
    role = "app" if record and record[1] == "app" else "migrate"
    if any(not re.fullmatch(rf"(?:docker.io/library/)?semel-{role}@sha256:[0-9a-f]{{64}}", digest)
           for digest in image.get("RepoDigests") or []):
        return None
    if config.get("WorkingDir") != "/app" or config.get("Entrypoint") != ["docker-entrypoint.sh"]:
        return None
    entries = config.get("Env") or []
    env = dict(item.split("=", 1) for item in entries)
    if len(env) != len(entries):
        return None
    if role == "app":
        rev = record[0]
        if (rev not in approved or config.get("Cmd") != ["node", "dist/index.js"]
                or config.get("User") != "node" or env.get("NODE_ENV") != "production"):
            return None
    else:
        rev = env.get("VITE_COMMIT_SHA")
        if (config.get("Cmd") != ["node"] or env.get("PNPM_HOME") != "/pnpm"
                or not rev or rev not in approved or env.get("VITE_APP_VERSION") != approved[rev]
                or (record and record != [rev, "migrate"])):
            return None
    created = dt.datetime.fromisoformat(image["Created"].replace("Z", "+00:00"))
    if not created.tzinfo or now - created.timestamp() < (12 if record else 24) * 3600:
        return None
    return (created.timestamp(), ident, rev)


def free_mib():
    require(docker("info", "--format", "{{.DockerRootDir}}") == "/var/lib/docker")
    value = command("df", "-Pm", "--", "/var/lib/docker").splitlines()[1].split()[3]
    require(value.isdecimal())
    return int(value)


def release_usage():
    """Account for immutable trees separately from other files. No path leaves the host."""
    folder = ROOT / "releases"
    if not folder.is_dir() or folder.is_symlink():
        return []
    totals = dict(active=0, recent=0, old=0, other=0)
    active = (ROOT / "current").resolve(strict=True)
    now = time.time()
    for line in command("du", "-axm", "--max-depth=1", "--", str(folder)).splitlines():
        size, sep, path = line.partition("\t")
        require(sep and size.isdecimal())
        path = Path(path)
        if path == folder:
            continue
        require(path.parent == folder)
        group = "other"
        if SHA.fullmatch(path.name) and not path.is_symlink() and path.is_dir():
            group = "active" if path == active else (
                "old" if now - path.stat().st_mtime >= 86400 else "recent")
        totals[group] += int(size)
    return [f"src_{key}={value}MiB" for key, value in totals.items()]


def image_profile():
    """Count shapes and age, never decide deletion from shape or age alone."""
    ids = set(docker("image", "ls", "-q", "--no-trunc", "--filter", "dangling=true").splitlines())
    require(len(ids) <= 200 and all(IMAGE.fullmatch(i) for i in ids))
    if not ids:
        return ["dangling=0"]
    images = json.loads(docker("image", "inspect", *sorted(ids)))
    require(len(images) == len(ids) and {i["Id"] for i in images} == ids)
    now = time.time()
    counts = dict(runtime=0, builder=0, other=0, older24h=0, older72h=0,
                  stamped=0, compose=0, digests=0)
    for item in images:
        cfg = item.get("Config") or {}
        env = dict(pair.split("=", 1) for pair in cfg.get("Env") or [] if "=" in pair)
        labels = cfg.get("Labels") or {}
        counts["stamped"] += bool(SHA.fullmatch(env.get("VITE_COMMIT_SHA", "")))
        counts["compose"] += labels.get("com.docker.compose.project") == "semel"
        counts["digests"] += bool(item.get("RepoDigests"))
        kind = "other"
        if cfg.get("WorkingDir") == "/app" and cfg.get("Entrypoint") == ["docker-entrypoint.sh"]:
            if cfg.get("Cmd") == ["node", "dist/index.js"] and cfg.get("User") == "node":
                kind = "runtime"
            elif cfg.get("Cmd") == ["node"] and env.get("PNPM_HOME") == "/pnpm":
                kind = "builder"
        counts[kind] += 1
        created = dt.datetime.fromisoformat(item["Created"].replace("Z", "+00:00"))
        require(created.tzinfo)
        age = now - created.timestamp()
        counts["older24h"] += age >= 86400
        counts["older72h"] += age >= 259200
    return [f"untagged_{k}={v}" for k, v in counts.items()]


def storage_audit():
    """Read-only summary for the approved SEMEL mount and Docker categories."""
    free = free_mib()
    allowed = {"releases", "downloads", "images", "db", "backups", "logs", "mail", "vmail"}
    usage = {"root": 0}
    for line in command("du", "-x", "-m", "--max-depth=1", "--", str(ROOT)).splitlines():
        match = re.fullmatch(r"([0-9]+)\s+(.+)", line)
        require(match is not None)
        size, path = match.groups()
        require(size.isdecimal())
        if path == str(ROOT):
            key = "root"
        else:
            require(path.startswith(str(ROOT) + "/"))
            key = path.removeprefix(str(ROOT) + "/")
            require("/" not in key)
            if key not in allowed:
                continue
        usage[key] = int(size)
    docker_rows = docker("system", "df", "--format", "{{.Type}}|{{.Size}}|{{.Reclaimable}}").splitlines()
    require(1 <= len(docker_rows) <= 4)
    types = {"Images": "images", "Containers": "containers", "Local Volumes": "volumes", "Build Cache": "build_cache"}
    docker_usage = {}
    for line in docker_rows:
        fields = line.split("|")
        require(len(fields) == 3 and fields[0] in types)
        require(all(re.fullmatch(r"[0-9.]+(?:B|kB|MB|GB|TB|KiB|MiB|GiB|TiB)?(?: \([0-9.]+%\))?", value) for value in fields[1:]))
        docker_usage[types[fields[0]]] = fields[1] + ",reclaimable=" + fields[2]
    details = ["CAPACITY_AUDIT", f"free={free}MiB"]
    details.extend(f"{key}={usage[key]}MiB" for key in ("root", "releases", "downloads", "images", "db", "backups", "logs", "mail", "vmail") if key in usage)
    details.extend(f"docker_{key}={value}" for key, value in sorted(docker_usage.items()))
    if (ROOT / "releases").is_dir():
        details.extend(release_usage())
        details.extend(image_profile())
    return " ".join(details)


def mount_paths(root):
    # Detect nested and same-filesystem bind mounts before walking a release.
    prefix = str(root / "releases")
    mounts = set()
    try:
        with open("/proc/self/mountinfo", encoding="utf-8") as stream:
            for line in stream:
                fields = line.split()
                require(len(fields) >= 6 and "-" in fields)
                mount = re.sub(r"\\([0-7]{3})", lambda match: chr(int(match[1], 8)), fields[4])
                if mount == prefix or mount.startswith(prefix + "/"):
                    mounts.add(mount)
    except OSError:
        raise RuntimeError("Mount inventory unavailable") from None
    return mounts


def verify_site(active, phase="all"):
    if phase in {"all", "release_pointer"}:
        require(SHA.fullmatch(active) and (ROOT / "current").resolve(strict=True) == ROOT / "releases" / active)
    if phase in {"all", "health"}:
        health = json.loads(command("curl", "--noproxy", "*", "-fsS", "--max-time", "6",
                                    "http://127.0.0.1:3000/api/health"))
        require(health["ok"] is True and health["version"]["commit"] == active
                and health["db"]["status"] == "ok"
                and health["db"]["applied"] == health["db"]["expected"])
    if phase in {"all", "container_image"}:
        app = docker("inspect", "-f", "{{.Image}}", "semel-app-1")
        require(IMAGE.fullmatch(app))
        if phase == "all":
            return {app, docker("image", "inspect", "-f", "{{.Id}}", "semel-migrate:latest")}
    return set()


def plan(active, releases, receipts):
    used = verify_site(active)
    containers = docker("ps", "-aq", "--no-trunc").splitlines()
    require(containers and all(re.fullmatch("[0-9a-f]{64}", i) for i in containers))
    used.update(docker("container", "inspect", "-f", "{{.Image}}", *containers).splitlines())
    require(all(IMAGE.fullmatch(i) for i in used))
    # Image eligibility comes from the verified deployment history alone. An old
    # release whose source directory was already removed still leaves its image
    # behind, and that image is exactly what has to be reclaimed; requiring the
    # directory here made every such image permanently ineligible (#94).
    available = {rev: tag for rev, tag in releases.items() if rev != active}
    ids = set(docker("image", "ls", "-q", "--no-trunc", "--filter", "dangling=true").splitlines())
    require(len(ids) <= 200 and all(IMAGE.fullmatch(i) for i in ids))
    if not ids:
        return []
    images = json.loads(docker("image", "inspect", *sorted(ids)))
    require({i["Id"] for i in images} == ids)
    now = time.time()
    return sorted(row for image in images if (row := candidate(image, used, available, now, receipts)))


def image_inventory(active, releases, receipts):
    """Aggregate, path-free counts explaining why images are or are not eligible.

    Only totals leave the VDS: no image ID, no tag, no path, no row data. This is
    what turns a bare CAPACITY_BLOCKED into an actionable measurement (#94).
    """
    used = verify_site(active)
    containers = docker("ps", "-aq", "--no-trunc").splitlines()
    require(containers and all(re.fullmatch("[0-9a-f]{64}", i) for i in containers))
    used.update(docker("container", "inspect", "-f", "{{.Image}}", *containers).splitlines())
    require(all(IMAGE.fullmatch(i) for i in used))
    available = {rev: tag for rev, tag in releases.items() if rev != active}
    ids = set(docker("image", "ls", "-q", "--no-trunc", "--filter", "dangling=true").splitlines())
    require(len(ids) <= 200 and all(IMAGE.fullmatch(i) for i in ids))
    counts = {"dangling": len(ids), "eligible": 0, "in_use": 0, "tagged": 0,
              "unapproved_revision": 0, "unexpected_config": 0, "too_recent": 0}
    if not ids:
        return counts
    images = json.loads(docker("image", "inspect", *sorted(ids)))
    require({i["Id"] for i in images} == ids)
    now = time.time()
    for image in images:
        if candidate(image, used, available, now, receipts):
            counts["eligible"] += 1
            continue
        if image["Id"] in used:
            counts["in_use"] += 1
        elif image.get("RepoTags"):
            counts["tagged"] += 1
        else:
            config = image.get("Config") or {}
            env = dict(item.split("=", 1) for item in config.get("Env") or [] if "=" in item)
            record = (receipts or {}).get(image["Id"])
            rev = record[0] if record and record[1] == "app" else env.get("VITE_COMMIT_SHA")
            if rev not in available:
                counts["unapproved_revision"] += 1
            elif (config.get("WorkingDir") != "/app" or config.get("Entrypoint") != ["docker-entrypoint.sh"]
                  or (record and record[1] == "app" and (config.get("Cmd") != ["node", "dist/index.js"]
                                                         or config.get("User") != "node"
                                                         or env.get("NODE_ENV") != "production"))
                  or (not (record and record[1] == "app") and (config.get("Cmd") != ["node"]
                                                               or env.get("PNPM_HOME") != "/pnpm"
                                                               or env.get("VITE_APP_VERSION") != available.get(rev)))):
                counts["unexpected_config"] += 1
            else:
                counts["too_recent"] += 1
    return counts


def protected_history(history, active):
    require(isinstance(history, list) and 4 <= len(history) <= 100)
    require(all(SHA.fullmatch(r) and TAG.fullmatch(t) for r, t in history))
    require(len(set(r for r, _ in history)) == len(history))
    require(active == history[0][0])
    return dict(history[3:])  # Protect latest confirmed production and two fallbacks.


def release_references():
    ids = docker("ps", "-aq", "--no-trunc").splitlines()
    require(len(ids) <= 200 and all(re.fullmatch("[0-9a-f]{64}", item) for item in ids))
    if not ids:
        return set()
    paths = docker("inspect", "-f", '{{ index .Config.Labels "com.docker.compose.project.working_dir" }}', *ids).splitlines()
    require(len(paths) == len(ids))
    return {item for item in paths if item.startswith(str(ROOT / "releases") + "/")}


def safe_old_release(sha, references, mounts, now, *, archive_hash=None):
    if not SHA.fullmatch(sha):
        return None
    path = ROOT / "releases" / sha
    try:
        root_info = path.lstat()
        if not path.is_dir() or path.is_symlink() or root_info.st_dev != ROOT.stat().st_dev:
            return None
        if now - root_info.st_mtime < 24 * 3600 or str(path) in mounts:
            return None
        if any(mount.startswith(str(path) + "/") for mount in mounts):
            return None
        if any(ref == str(path) or ref.startswith(str(path) + "/") for ref in references):
            return None
        if not (path / "docker-compose.production.yml").is_file():
            return None
        # The first deliveries used git archive over SSH before rollout.sh.
        # Never admit those to the generic recovery path: only a full tree
        # verified against the historical Git export can be considered.
        if not (path / "scripts" / "rollout.sh").is_file() and (
                archive_hash is None or not all((path / name).is_file() for name in
                                              ("Dockerfile", "package.json", "pnpm-lock.yaml"))):
            return None
        if any((path / name).exists() for name in {"db", "backups", "logs", "mail", "vmail", "downloads"}):
            return None
        for directory, dirs, files in os.walk(path, topdown=True, followlinks=False):
            current = Path(directory)
            for name in dirs + files:
                child = current / name
                info = child.lstat()
                if child.is_symlink() or info.st_dev != root_info.st_dev or (child.is_file() and info.st_nlink != 1):
                    return None
                if name.startswith(".env") and not name.endswith(".example"):
                    return None
        if not shutil.rmtree.avoids_symlink_attacks:
            return None
        if archive_hash is not None and not matches_archive(path, archive_hash):
            return None
        return path
    except OSError:
        return None


def recover_old_releases(active, approved):
    stage = "inventory"
    try:
        stage = "inventory_pointer"
        active_path = ROOT / "releases" / active
        require((ROOT / "current").resolve(strict=True) == active_path)
        require(not (ROOT / "current.next").exists() and not (ROOT / "current.next").is_symlink())
        stage = "inventory_mounts"
        mounts = mount_paths(ROOT)
        stage = "inventory_container_references"
        references = release_references()
        stage = "inventory_release_candidates"
        now = time.time()
        choices = []
        for sha in approved:
            path = safe_old_release(sha, references, mounts, now)
            if path is not None and sha != active:
                choices.append((path.stat().st_mtime, sha, path))
        for _, sha, path in sorted(choices)[:RELEASE_LIMIT]:
            stage = "before_remove"
            if free_mib() >= GOAL:
                break
            require(sha != (ROOT / "current").resolve(strict=True).name)
            require(not (ROOT / "current.next").exists() and not (ROOT / "current.next").is_symlink())
            require(path == ROOT / "releases" / sha and path.is_dir() and not path.is_symlink())
            require(not any(mount == str(path) or mount.startswith(str(path) + "/") for mount in mount_paths(ROOT)))
            refs = release_references()
            require(not any(ref == str(path) or ref.startswith(str(path) + "/") for ref in refs))
            require(safe_old_release(sha, refs, mount_paths(ROOT), time.time()) == path)
            stage = "remove_tree"
            shutil.rmtree(path)
            stage = "verify_after_remove"
            verify_site(active)
    except Exception:
        raise RuntimeError(f"capacity-release-{stage}") from None


def digest_file(stream):
    digest = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b""):
        digest.update(chunk)
    return digest.hexdigest()


def tree_digest(entries):
    require(len(entries) == len({entry[0] for entry in entries}))
    return hashlib.sha256(json.dumps(sorted(entries), separators=(",", ":")).encode()).hexdigest()


def archive_digest(sha):
    """On the runner, hash exactly the export used by CI. Never extract or run it."""
    require(SHA.fullmatch(sha))
    entries = []
    with subprocess.Popen(["git", "archive", "--format=tar", sha], stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL) as proc:
        try:
            with tarfile.open(fileobj=proc.stdout, mode="r|") as archive:
                for entry in archive:
                    if entry.isdir():
                        entries.append((entry.name, "dir"))
                    elif entry.isfile():
                        with archive.extractfile(entry) as stream:
                            entries.append((entry.name, digest_file(stream)))
                    else:
                        return None
            proc.stdout.read()
        finally:
            proc.stdout.close()
        require(proc.wait() == 0)
    return tree_digest(entries)


def source_payload(payload, names):
    history = payload["history"]
    protected_history(history, history[0][0])
    require(0 < len(names) <= 100 and all(SHA.fullmatch(s) for s in names))
    require(len(set(names)) == len(names))
    protected = set(payload["excluded"]) | {r for r, _ in history[:3]}
    # Only reachable versions of this repository, never arbitrary VDS objects.
    known = set(command("git", "rev-list", "HEAD").splitlines())
    sources = {}
    for sha in sorted(set(names).intersection(known) - protected):
        digest = archive_digest(sha)
        if digest:
            sources[sha] = digest
    return dict(history=history, exports={}, sources=sources, excluded=payload["excluded"])


def matches_archive(path, expected):
    """Extra files, unreadable entries, links and changed bytes all veto removal."""
    entries = []
    def fail(error):
        raise error
    try:
        for directory, dirs, files in os.walk(path, onerror=fail, followlinks=False):
            for name in dirs + files:
                child = Path(directory) / name
                rel = child.relative_to(path).as_posix()
                info = child.lstat()
                if stat.S_ISDIR(info.st_mode):
                    entries.append((rel, "dir"))
                elif stat.S_ISREG(info.st_mode) and info.st_nlink == 1:
                    with os.fdopen(os.open(child, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as stream:
                        if not os.path.samestat(info, os.fstat(stream.fileno())):
                            return False
                        entries.append((rel, digest_file(stream)))
                else:
                    return False
        return tree_digest(entries) == expected
    except OSError:
        return False


def source_references():
    references = release_references()
    ids = docker("ps", "-aq", "--no-trunc").splitlines()
    require(ids and all(re.fullmatch("[0-9a-f]{64}", item) for item in ids))
    rows = docker("inspect", "-f", "{{json .Mounts}}", *ids).splitlines()
    require(len(rows) == len(ids))
    for row in rows:
        for mount in json.loads(row) or []:
            if mount["Type"] == "bind":
                references.add(str(Path(mount["Source"]).resolve(strict=False)))
    for link in ROOT.iterdir():
        if link.is_symlink():
            references.add(str(link.resolve(strict=False)))
    return references


def exact_sources(mode, history, sources, excluded):
    active = history[0][0]
    protected_history(history, active)
    require((ROOT / "releases").resolve(strict=True) == ROOT / "releases")
    require(len(sources) <= 100 and all(SHA.fullmatch(k) and re.fullmatch("[a-f0-9]{64}", v)
                                      for k, v in sources.items()))
    protected = {r for r, _ in history[:3]} | set(excluded)
    require(not protected.intersection(sources))
    verify_site(active)
    def candidates(refs, mounts, sha):
        require(not os.path.lexists(ROOT / "current.next"))
        root = ROOT / "releases" / sha
        if any(Path(ref) in root.parents for ref in refs):
            return None
        path = safe_old_release(sha, refs, mounts, time.time(), archive_hash=sources[sha])
        if not path or time.time() - path.stat().st_ctime < 86400:
            return None
        return path
    refs, mounts = source_references(), mount_paths(ROOT)
    matches = []
    for sha in sources:
        path = candidates(refs, mounts, sha)
        if path:
            matches.append((path.stat().st_mtime, sha, path))
    removed = 0
    if mode == "source-cleanup":
        for _, sha, path in sorted(matches)[:RELEASE_LIMIT]:
            if free_mib() >= GOAL:
                break
            verify_site(active)
            require(path == candidates(source_references(), mount_paths(ROOT), sha))
            shutil.rmtree(path)
            removed += 1
            verify_site(active)
    return (f"CAPACITY_AUDIT free={free_mib()}MiB compared={len(sources)} "
            f"exact={len(matches)} removed={removed}")


def builder_tags():
    """The Actions checkout must contain the release tag and its history on main."""
    known = set(command("git", "rev-list", "HEAD").splitlines())
    result = {}
    for tag in command("git", "tag", "--list", "v*", "--sort=-creatordate").splitlines()[:100]:
        if not TAG.fullmatch(tag):
            continue
        rev = command("git", "rev-parse", "--verify", tag + "^{commit}")
        if SHA.fullmatch(rev) and rev in known:
            result[tag] = rev
    return result


def builder_plan(active, history, tags, excluded):
    """Only reproducible, old build stages. Never runtime images or containers."""
    protected_history(history, active)
    require(isinstance(tags, dict) and len(tags) <= 100 and isinstance(excluded, list))
    require(all(SHA.fullmatch(v) and TAG.fullmatch(k) for k, v in tags.items()))
    require(all(SHA.fullmatch(v) for v in excluded))
    protected = {r for r, _ in history[:3]} | set(excluded)
    approved = {v: k for k, v in tags.items() if v not in protected}
    # No receipts: candidate() can only match the node builder with exact
    # source SHA and VITE_APP_VERSION. Production and two fallbacks stay protected.
    rows = plan(active, approved, {})
    cutoff = time.time() - 72 * 3600
    return [row for row in rows if row[0] <= cutoff]


def main(mode, history, receipts=None, sources=None, excluded=None):
    stage = "input"
    try:
        require(mode in {"audit", "check", "recover", "source-preview", "source-cleanup", "builder-preview", "builder-cleanup"})
        require(all(IMAGE.fullmatch(key) and SHA.fullmatch(rev) and role in {"migrate", "app"}
                    for key, (rev, role) in (receipts or {}).items()))
        stage = "lock"
        with (ROOT / ".storage-guard.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            if mode in {"source-preview", "source-cleanup"}:
                stage = "exact_sources"
                require(isinstance(sources, dict) and isinstance(excluded, list))
                return exact_sources(mode, history, sources, excluded)
            if mode == "audit":
                stage = "read_only_audit"
                return storage_audit()
            stage = "active_release"
            active = (ROOT / "current").resolve(strict=True).name
            if mode in {"builder-preview", "builder-cleanup"}:
                stage = "builder_inventory"
                rows = builder_plan(active, history, sources, excluded)
                removed = 0
                if mode == "builder-cleanup":
                    for entry in rows[:LIMIT]:
                        if free_mib() >= GOAL:
                            break
                        require(entry in builder_plan(active, history, sources, excluded))
                        docker("image", "rm", "--no-prune", entry[1])
                        removed += 1
                        verify_site(active)
                return (f"CAPACITY_AUDIT free={free_mib()}MiB eligible_builders={len(rows)} "
                        f"removed={removed} protected_history={len(history[:3])} excluded={len(excluded)}")
            if mode == "check":
                # A read-only capacity measurement must remain available even
                # when the cleanup evidence history is incomplete. It never
                # plans or removes anything; only recover depends on proving
                # which old releases are safe to remove.
                for phase in ("release_pointer", "health", "container_image"):
                    stage = "active_site_" + phase
                    verify_site(active, phase)
                stage = "final_capacity_check"
                free = free_mib()
                if free >= GOAL:
                    return "CAPACITY_READY"
                if free >= 5120:
                    return f"CAPACITY_LOW_{free}MIB"
                return f"CAPACITY_BLOCKED_{free}MIB"
            stage = "release_history"
            require(all(SHA.fullmatch(r) and TAG.fullmatch(t) for r, t in history))
            # Retention eligibility comes from verified deployment history, not
            # from whether every historical source directory is still present.
            # Missing source directories are harmless: release cleanup checks
            # each path independently, while image cleanup also checks all live
            # and stopped containers before considering an image.
            approved = protected_history(history, active)
            for phase in ("release_pointer", "health", "container_image"):
                stage = "active_site_" + phase
                verify_site(active, phase)
            stage = "docker_image_inventory"
            inventory = plan(active, approved, receipts)
            if mode == "recover":
                stage = "remove_verified_unused_images"
                for entry in inventory[:LIMIT]:
                    if free_mib() >= GOAL:
                        break
                    require(entry in plan(active, approved, receipts))
                    docker("image", "rm", "--no-prune", entry[1])
                    verify_site(active)
                stage = "remove_unreferenced_old_releases"
                recover_old_releases(active, approved)
            stage = "final_capacity_check"
            free = free_mib()
            if free >= GOAL:
                return "CAPACITY_READY"
            eligible = bool(plan(active, approved, receipts))
            if eligible:
                status = "LOW" if free >= 5120 else "BLOCKED"
                return f"CAPACITY_{status}_ELIGIBLE_{free}MIB"
            # Nothing can be reclaimed: say why, in aggregate and without any
            # path, image ID or row data, so the next step is a measurement and
            # not a guess (#94).
            counts = image_inventory(active, approved, receipts)
            detail = " ".join(f"{key}={value}" for key, value in counts.items())
            status = "LOW" if free >= 5120 else "BLOCKED"
            return f"CAPACITY_{status}_{free}MIB {detail}"
    except Exception as error:
        message = str(error)
        if re.fullmatch(r"capacity-release-[a-z_]+", message):
            raise RuntimeError(message) from None
        raise RuntimeError(f"capacity-stage-{stage}") from None


if __name__ == "__main__":
    if sys.argv[1] == "builder-tags":
        with open(sys.argv[2], encoding="utf8") as file:
            payload = json.load(file)
        print(json.dumps(dict(history=payload["history"], exports={}, sources=builder_tags(),
                              excluded=payload["excluded"]), separators=(",", ":")))
        sys.exit(0)
    if sys.argv[1] == "fingerprints":
        try:
            with open(sys.argv[2], encoding="utf8") as file:
                result = source_payload(json.load(file), sys.stdin.read(4200).splitlines())
            print(json.dumps(result, separators=(",", ":")))
        except Exception:
            sys.exit("Source verification unavailable")
        sys.exit(0)
    try:
        payload = json.loads(base64.b64decode(sys.argv[2], validate=True))
        print(main(sys.argv[1], payload["history"], payload["exports"],
                   payload.get("sources"), payload.get("excluded")))
    except Exception as error:
        message = str(error)
        if re.fullmatch(r"capacity-(?:stage|release)-[a-z_]+", message):
            print("CAPACITY_UNAVAILABLE_" + message.removeprefix("capacity-").replace("-", "_").upper())
        else:
            print("CAPACITY_UNAVAILABLE")
        sys.exit(1)
