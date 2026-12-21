"""Bounded recovery of obsolete SEMEL *migration build images* only.

Run by the production workflow over SSH. No filesystem traversal or cleanup,
no docker prune, no host diagnostics in public logs.
"""
import base64
import datetime as dt
import fcntl
import json
from pathlib import Path
import re
import subprocess
import sys
import time


SHA = re.compile("[0-9a-f]{40}")
IMAGE = re.compile("sha256:[0-9a-f]{64}")
TAG = re.compile(r"v\d{4}\.\d{2}\.\d{2}-[1-9]\d*")
ROOT = Path("/opt/semel")
GOAL = 8192
LIMIT = 5


def require(condition):
    if not condition:
        raise RuntimeError("Unavailable")


def command(*args):
    return subprocess.check_output(args, timeout=30, text=True,
                                   stderr=subprocess.DEVNULL).strip()


def docker(*args):
    return command("docker", "--host", "unix:///var/run/docker.sock", *args)


def candidate(image, used, approved, now):
    ident = image["Id"]
    if not IMAGE.fullmatch(ident) or ident in used or image.get("RepoTags"):
        return None
    if any(not re.fullmatch(r"(?:docker.io/library/)?semel-migrate@sha256:[0-9a-f]{64}", digest)
           for digest in image.get("RepoDigests") or []):
        return None
    config = image["Config"]
    if (config.get("WorkingDir") != "/app" or config.get("Cmd") != ["node"]
            or config.get("Entrypoint") != ["docker-entrypoint.sh"]):
        return None
    entries = config.get("Env") or []
    env = dict(item.split("=", 1) for item in entries)
    rev = env.get("VITE_COMMIT_SHA")
    if (len(env) != len(entries) or env.get("PNPM_HOME") != "/pnpm"
            or not rev or rev not in approved or env.get("VITE_APP_VERSION") != approved[rev]):
        return None
    created = dt.datetime.fromisoformat(image["Created"].replace("Z", "+00:00"))
    if not created.tzinfo or now - created.timestamp() < 24 * 3600:
        return None
    return (created.timestamp(), ident, rev)


def free_mib():
    require(docker("info", "--format", "{{.DockerRootDir}}") == "/var/lib/docker")
    value = command("df", "-Pm", "--", "/var/lib/docker").splitlines()[1].split()[3]
    require(value.isdecimal())
    return int(value)


def verify_site(active):
    require(SHA.fullmatch(active) and (ROOT / "current").resolve(strict=True) == ROOT / "releases" / active)
    health = json.loads(command("curl", "--noproxy", "*", "-fsS", "--max-time", "6",
                                "http://127.0.0.1:3000/api/health"))
    require(health["ok"] is True and health["version"]["commit"] == active
            and health["db"]["status"] == "ok"
            and health["db"]["applied"] == health["db"]["expected"])
    app = docker("inspect", "-f", "{{.Image}}", "semel-app-1")
    require(app == docker("image", "inspect", "-f", "{{.Id}}", "semel-app:latest"))
    return {app, docker("image", "inspect", "-f", "{{.Id}}", "semel-migrate:latest")}


def plan(active, releases):
    used = verify_site(active)
    containers = docker("ps", "-aq", "--no-trunc").splitlines()
    require(containers and all(re.fullmatch("[0-9a-f]{64}", i) for i in containers))
    used.update(docker("container", "inspect", "-f", "{{.Image}}", *containers).splitlines())
    require(all(IMAGE.fullmatch(i) for i in used))
    available = {rev: tag for rev, tag in releases.items() if rev != active
                 and (ROOT / "releases" / rev / "docker-compose.production.yml").is_file()}
    ids = set(docker("image", "ls", "-q", "--no-trunc", "--filter", "dangling=true").splitlines())
    require(len(ids) <= 200 and all(IMAGE.fullmatch(i) for i in ids))
    if not ids:
        return []
    images = json.loads(docker("image", "inspect", *sorted(ids)))
    require({i["Id"] for i in images} == ids)
    now = time.time()
    return sorted(row for image in images if (row := candidate(image, used, available, now)))


def protected_history(history, active):
    require(isinstance(history, list) and 4 <= len(history) <= 100)
    require(all(SHA.fullmatch(r) and TAG.fullmatch(t) for r, t in history))
    require(len(set(r for r, _ in history)) == len(history))
    require(active == history[0][0])
    return dict(history[3:])  # Protect latest confirmed production and two fallbacks.


def main(mode, history):
    require(mode in {"check", "recover"})
    with (ROOT / ".storage-guard.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        active = (ROOT / "current").resolve(strict=True).name
        require(all(SHA.fullmatch(r) and TAG.fullmatch(t) for r, t in history))
        observed = [(r, t) for r, t in history if (ROOT / "releases" / r / "docker-compose.production.yml").is_file()]
        approved = protected_history(observed, active)
        inventory = plan(active, approved)
        if mode == "recover":
            for entry in inventory[:LIMIT]:
                if free_mib() >= GOAL:
                    break
                require(entry in plan(active, approved))
                docker("image", "rm", "--no-prune", entry[1])
                verify_site(active)
        free = free_mib()
        if free >= GOAL:
            return "CAPACITY_READY"
        if free >= 5120:
            return "CAPACITY_LOW"
        return "CAPACITY_BLOCKED_ELIGIBLE" if plan(active, approved) else "CAPACITY_BLOCKED"


if __name__ == "__main__":
    try:
        print(main(sys.argv[1], json.loads(base64.b64decode(sys.argv[2], validate=True))))
    except Exception:
        print("CAPACITY_UNAVAILABLE")
        sys.exit(1)
