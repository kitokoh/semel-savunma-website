"""Prepare public version information for the exact APK pair verified by CI."""
import hashlib
import json
import os
from pathlib import Path
import re
import sys


APPS = {
    "stock": ("com.semelsavunma.semel_stock", "b294fb8c951b1ceb8117432c91a6739a0b67b5eb6afdc553174098bcfad3ca51"),
    "client": ("com.semelsavunma.client", "c9c71cd741616d5f2e8e6b7263e98cb5ba87d51c38131bd4818fe0885a72df35"),
}


def require(condition):
    if not condition:
        raise ValueError("Android publication record rejected")


def digest(path):
    require(not path.is_symlink() and path.is_file() and path.stat().st_size > 0)
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def metadata(flavor, build):
    require(type(build) is int and 0 < build <= 2_100_000_000)
    package, pin = APPS[flavor]
    return dict(schema=1, package=package, versionCode=build, signerSha256=pin)


def receipt(source, build, paths):
    require(re.fullmatch("[0-9a-f]{40}", source))
    return dict(source=source, build=build, apps={
        app: {**metadata(app, build), "sha256": digest(paths[app])} for app in APPS
    })


def read_record(file):
    require(not file.is_symlink() and file.is_file() and file.stat().st_size <= 4096)
    data = json.loads(file.read_bytes())
    require(isinstance(data, dict) and type(data.get("build")) is int)
    return data


def locked_pair(root):
    require(not root.is_symlink() and not (root / "releases").is_symlink())
    match = re.fullmatch(r"releases/([a-f0-9]{40})\.apk", os.readlink(root / "latest.apk"))
    require(match and os.readlink(root / "latest-client.apk") == f"releases/{match[1]}-client.apk")
    return match[1]


def stage_pair(root, source):
    releases = root / "releases"
    pending = releases / f".incoming-{source}"
    require(pending.is_dir() and not pending.is_symlink())
    paths = {app: pending / f"semel-{app}-test.apk" for app in APPS}
    manifest = pending / "verified.android.json"
    record = read_record(manifest)
    require(record == receipt(source, record["build"], paths))
    previous = releases / f"{locked_pair(root)}.android.json"
    if previous.exists() or previous.is_symlink():
        require(record["build"] > read_record(previous)["build"])
    files = [(paths["stock"], releases / f"{source}.apk"),
             (paths["client"], releases / f"{source}-client.apk"),
             (manifest, releases / f"{source}.android.json")]
    # Only an identical, previously interrupted deployment may reuse a file.
    for src, dest in files:
        if dest.exists() or dest.is_symlink():
            require(digest(dest) == digest(src))
    for src, dest in files:
        if not dest.exists():
            os.link(src, dest)
        src.unlink()
    pending.rmdir()


def prepare(root, public, source, changed):
    require(re.fullmatch("[0-9a-f]{40}", source))
    releases = root / "releases"
    active = locked_pair(root)
    require((source != active) == changed)
    record = releases / f"{source}.android.json"
    require(not public.is_symlink() and (not public.exists() or
            all(p.name in ("stock.json", "client.json") and not p.is_symlink() for p in public.iterdir())))
    public.mkdir(exist_ok=True)
    public.chmod(0o755)
    if not changed and not record.exists() and not record.is_symlink():
        # Legacy installations never acquire a guessed build or signing identity.
        require(not any(public.iterdir()))
        return
    data = read_record(record)
    paths = {"stock": releases / f"{source}.apk", "client": releases / f"{source}-client.apk"}
    require(data == receipt(source, data["build"], paths))
    previous = releases / f"{active}.android.json"
    if changed and (previous.exists() or previous.is_symlink()):
        require(data["build"] > read_record(previous)["build"])
    require(locked_pair(root) == active)
    for app in APPS:
        # Publish exactly the four public fields, never an APK, path or credential.
        path = public / f"{app}.json"
        payload = json.dumps(metadata(app, data["build"]), separators=(",", ":"))
        if path.exists():
            require(path.is_file() and path.read_text() == payload)
        else:
            with path.open("x") as stream:
                stream.write(payload)
            path.chmod(0o644)


if __name__ == "__main__":
    try:
        mode = sys.argv[1]
        if mode == "record":
            # Only invoked after sign-android.sh verified both release certificates.
            base = Path("mobile-artifact")
            files = {app: base / f"semel-{app}-test.apk" for app in APPS}
            with (base / "verified.android.json").open("x") as output:
                json.dump(receipt(os.environ["GITHUB_SHA"], int(os.environ["GITHUB_RUN_NUMBER"]), files), output)
        elif mode == "prepare":
            require(sys.argv[3] in ("true", "false"))
            root = Path("/opt/semel/downloads/mobile")
            if sys.argv[3] == "true":
                require(re.fullmatch("[0-9a-f]{40}", sys.argv[2]) and locked_pair(root) != sys.argv[2])
                stage_pair(root, sys.argv[2])
            prepare(root, Path("android-public"), sys.argv[2], sys.argv[3] == "true")
        else:
            raise ValueError()
    except (KeyError, OSError, IndexError, TypeError, ValueError):
        raise SystemExit("Android publication record rejected") from None
