"""Extract complete Docker export IDs from successful SEMEL delivery jobs.

Reads logs in memory on the Actions runner only. Partial, masked and
ambiguous IDs are never reconstructed. No log content is forwarded.
"""
import json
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
    if f"Active release: /opt/semel/releases/{sha}" not in lines:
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


def read_log(run):
    return subprocess.check_output(
        ["gh", "run", "view", str(run), "--repo", os.environ["GITHUB_REPOSITORY"], "--log"],
        timeout=12, stderr=subprocess.DEVNULL, encoding="utf8", errors="replace",
    )


def manual_delivery(lines, sha):
    if not lines:  # CI-only dispatch without the production job
        return False
    receipts = [line for line in lines if line.startswith("SEMEL_ACTIVATED=")]
    pointers = [line for line in lines if line.startswith("Active release: ")]
    if receipts != ["SEMEL_ACTIVATED=" + sha] or pointers != ["Active release: /opt/semel/releases/" + sha]:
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
        if attempts < 15:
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
            if f"Active release: /opt/semel/releases/{sha}" not in deployment_lines(body):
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


if __name__ == "__main__":
    json.dump(collect([json.loads(line) for line in sys.stdin if line.strip()]), sys.stdout)
