"""Extract complete Docker export IDs from successful SEMEL delivery jobs.

Reads logs in memory on the Actions runner only. Partial, masked and
ambiguous IDs are never reconstructed. No log content is forwarded.
"""
import json
import base64
import binascii
import os
import re
import subprocess
import sys


def deployment_lines(log):
    lines = []
    for row in log.splitlines():
        job, _, rest = row.partition("\t")
        if job != "Déployer sur le VDS Verinox":
            continue
        _, _, message = rest.partition("\t")
        if re.match(r"^\d{4}-\d\d-\d\dT[\d:.]+Z ", message):
            lines.append(message.split(" ", 1)[1])
    return lines


def exports(log, sha):
    lines = deployment_lines(log)
    if not has_active_release(lines, sha):
        return {}
    receipt = {}
    for role in ("app", "migrate"):
        named = [m[1] for row in lines if (m := re.fullmatch(
            rf"(#\d+) naming to docker.io/library/semel-{role}:latest (?:[\d.]+s )?done", row))]
        if len(named) != 1 or f"Loaded image: semel-{role}:latest" not in lines:
            continue
        for kind in ("manifest", "manifest list", "config"):
            matches = [m[1] for row in lines if (m := re.fullmatch(
                rf"{named[0]} exporting {kind} (sha256:[a-f0-9]{{64}}) (?:[\d.]+s )?done", row))]
            if len(matches) == 1:
                receipt[matches[0]] = role
    return receipt


def decode_b64_line(line, prefix):
    if not line.startswith(prefix):
        return None
    encoded = line[len(prefix):]
    try:
        raw = base64.b64decode(encoded, validate=True)
        # Require canonical base64, avoiding permissive or ambiguous parsing.
        if base64.b64encode(raw).decode("ascii") != encoded:
            return None
        return raw.decode("utf8")
    except (binascii.Error, UnicodeDecodeError):
        return None


def has_active_release(lines, sha):
    expected = f"/opt/semel/releases/{sha}"
    pointers = [line for line in lines if line.startswith(("Active release: ", "ACTIVE_RELEASE_B64="))]
    return pointers in (["Active release: " + expected], [
        "ACTIVE_RELEASE_B64=" + base64.b64encode(expected.encode()).decode("ascii")])


def read_log(run):
    return subprocess.check_output(
        ["gh", "run", "view", str(run), "--repo", os.environ["GITHUB_REPOSITORY"], "--log"],
        timeout=12, stderr=subprocess.DEVNULL, encoding="utf8", errors="replace",
    )


def manual_delivery(lines, sha):
    if not lines:  # CI-only dispatch without the production job
        return False
    expected_receipt = "SEMEL_ACTIVATED=" + sha
    expected_pointer = "/opt/semel/releases/" + sha
    receipts = [line for line in lines if line.startswith(("SEMEL_ACTIVATED=", "SEMEL_ACTIVATED_B64="))]
    pointers = [line for line in lines if line.startswith(("Active release: ", "ACTIVE_RELEASE_B64="))]
    receipt_ok = receipts == [expected_receipt] or receipts == [
        "SEMEL_ACTIVATED_B64=" + base64.b64encode(expected_receipt.encode()).decode("ascii")]
    pointer_ok = pointers == ["Active release: " + expected_pointer] or pointers == [
        "ACTIVE_RELEASE_B64=" + base64.b64encode(expected_pointer.encode()).decode("ascii")]
    if not receipt_ok or not pointer_ok:
        raise ValueError("Cannot confirm manual delivery")
    if lines.index(receipts[0]) >= lines.index(pointers[0]):
        raise ValueError("Unexpected delivery order")
    return True


def collect(runs, fetch=read_log):
    history, result, seen = [], {}, set()
    attempts = 0
    for event, sha, tag, run, finished, status in sorted(runs, key=lambda r: (r[4], r[3]), reverse=True):
        if (event not in ("release", "workflow_dispatch") or status != "success"
                or not isinstance(tag, str) or not re.fullmatch(r"v\d{4}\.\d\d\.\d\d-[1-9]\d*", tag)):
            continue
        if not (re.fullmatch(r"[0-9a-f]{40}", sha) and type(run) is int and run > 0):
            raise ValueError("Invalid release history")
        if sha in seen:
            continue
        # Bound total log requests. Never skip over an unverified manual
        # activation to select an older fallback or cleanup candidate.
        body = ""
        if attempts < 60:
            attempts += 1
            try:
                body = fetch(run)
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
                if event == "workflow_dispatch":
                    raise ValueError("Manual delivery log unavailable") from None
        elif event == "workflow_dispatch":
            break
        if event == "workflow_dispatch":
            if not body.strip():
                raise ValueError("Empty manual delivery log")
            if not manual_delivery(deployment_lines(body), sha):
                continue
        elif event == "release":
            # Creating a GitHub Release is not a production deployment. Older
            # releases ran deployment from this event, but newer tags may be
            # deliberately left for an administrator to install later. Only
            # count a release whose production job proves its active pointer.
            if not has_active_release(deployment_lines(body), sha):
                continue
        seen.add(sha)
        history.append([sha, tag])
        for ident, role in exports(body, sha).items():
            result[ident] = None if ident in result else [sha, role]
        if len(history) == 100:
            break
    if len(history) < 4:
        raise ValueError("Insufficient verified delivery history")
    return {"history": history, "exports": {i: record for i, record in result.items() if record is not None}}


DEPLOY = "Déployer sur le VDS Verinox"


def api(path):
    # Newer CLI versions reject ANSI sequences even when stdout is a pipe.
    # Only capture job logs in memory. Never print the raw terminal content.
    flags = []
    if path.endswith("/logs") and "--allow-escape-sequences" in subprocess.check_output(
            ["gh", "api", "--help"], encoding="utf8", errors="replace", timeout=5):
        flags.append("--allow-escape-sequences")
    return subprocess.check_output(
        ["gh", "api", *flags, "repos/" + os.environ["GITHUB_REPOSITORY"] + "/actions/" + path],
        timeout=25, stderr=subprocess.DEVNULL, encoding="utf8", errors="replace",
    )


def production_jobs(runs, get=api):
    """Only use the successful VDS job, with a matching revision and activation.

    A masked historical record is never a candidate or a fallback. Exclude all
    attempts for that SHA, including earlier unmasked deliveries. The server
    must still match the newest verified SHA and retain two proven fallbacks.
    """
    verified, logs, excluded = [], {}, set()
    candidates = [r for r in runs if r[0] in ("release", "workflow_dispatch")
                  and isinstance(r[2], str) and re.fullmatch(r"v\d{4}\.\d\d\.\d\d-[1-9]\d*", r[2])]
    # A release and separate build-only runs often precede the one real
    # activation. Count enough jobs to cover older exports still on disk.
    for event, sha, tag, run, _, _status in sorted(candidates, key=lambda r: (r[4], r[3]), reverse=True)[:72]:
        if not re.fullmatch("[0-9a-f]{40}", sha) or type(run) is not int or run <= 0:
            raise ValueError("Invalid run")
        payload = json.loads(get(f"runs/{run}/jobs?filter=latest&per_page=100"))
        if payload["total_count"] != len(payload["jobs"]):
            raise ValueError("Incomplete job history")
        jobs = [j for j in payload["jobs"] if j["name"] == DEPLOY]
        if not jobs:
            continue
        if len(jobs) != 1:
            raise ValueError("Ambiguous deployment job")
        job = jobs[0]
        if job["conclusion"] != "success":
            continue
        ident = job["id"]
        if (job["status"] != "completed" or job["run_id"] != run or job["head_sha"] != sha
                or type(ident) is not int or ident <= 0 or not job["completed_at"]):
            raise ValueError("Mismatched deployment job")
        # Job logs have timestamps but no job/step prefixes. Keep all raw
        # output in memory and reuse the existing strict receipt validation.
        raw = get(f"jobs/{ident}/logs")
        body = "\n".join(DEPLOY + "\tstep\t" + line for line in raw.splitlines())
        lines = deployment_lines(body)
        if not lines:
            raise ValueError("Empty delivery job log")
        if any("***" in line for line in lines if line.startswith((
                "SEMEL_ACTIVATED=", "SEMEL_ACTIVATED_B64=", "Active release: ", "ACTIVE_RELEASE_B64="))):
            excluded.add(sha)
            continue
        if event == "workflow_dispatch":
            manual_delivery(lines, sha)
        elif not has_active_release(lines, sha):
            continue
        logs[ident] = body
        verified.append([event, sha, tag, ident, job["completed_at"], "success"])
    result = collect([r for r in verified if r[1] not in excluded], logs.__getitem__)
    result["excluded"] = sorted(excluded)
    print(f"Verified deliveries: {len(result['history'])}, protected masked revisions: {len(excluded)}",
          file=sys.stderr)
    return result


if __name__ == "__main__":
    source = [json.loads(line) for line in sys.stdin if line.strip()]
    json.dump(production_jobs(source) if sys.argv[1:] == ["--production-jobs"] else collect(source), sys.stdout)
