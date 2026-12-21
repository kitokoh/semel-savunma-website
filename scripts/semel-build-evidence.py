"""Extract complete Docker export IDs from successful SEMEL delivery jobs.

Reads logs in memory on the Actions runner only. Partial, masked and
ambiguous IDs are never reconstructed. No log content is forwarded.
"""
import json
import os
import re
import subprocess
import sys


def exports(log, sha):
    lines = []
    for row in log.splitlines():
        job, _, rest = row.partition("\t")
        if job != "Déployer sur le VDS Verinox":
            continue
        _, _, message = rest.partition("\t")
        if re.match(r"^\d{4}-\d\d-\d\dT[\d:.]+Z ", message):
            lines.append(message.split(" ", 1)[1])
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


def collect(history):
    result = {}
    for sha, tag, run in history[:15]:
        if not (re.fullmatch(r"[0-9a-f]{40}", sha) and type(run) is int and run > 0):
            raise ValueError("invalid history")
        try:
            body = subprocess.check_output(
                ["gh", "run", "view", str(run), "--repo", os.environ["GITHUB_REPOSITORY"], "--log"],
                timeout=12, stderr=subprocess.DEVNULL, encoding="utf8", errors="replace",
            )
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            continue
        for ident, role in exports(body, sha).items():
            result[ident] = None if ident in result else [sha, role]
    return {i: record for i, record in result.items() if record is not None}


if __name__ == "__main__":
    history = json.load(sys.stdin)
    json.dump({"history": [[r, t] for r, t, _ in history], "exports": collect(history)}, sys.stdout)
