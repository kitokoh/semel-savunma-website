#!/usr/bin/env python3
"""Print the immutable source revision of the verified, published APK pair."""
import os
import re
import sys
from pathlib import Path
from zipfile import BadZipFile, ZipFile

PAIR = re.compile(r"releases/([0-9a-f]{40})\.apk")
LINKS = ("latest.apk", "latest-client.apk")


def read_link(path: Path) -> str:
    """Return a link target, refusing anything that is not a plain symbolic link."""
    # A junction is a directory link on Windows; it must never stand in for a file link.
    if getattr(os.path, "isjunction", None) is not None and os.path.isjunction(path):
        raise ValueError("APK link is not a symbolic link")
    target = os.readlink(path)
    if not isinstance(target, str) or not target:
        raise ValueError("APK link has no readable target")
    return target.replace("\\", "/") if os.name == "nt" else target


def require_inside(root: Path, path: Path) -> Path:
    """Refuse a path that leaves the release directory, including through a junction."""
    if path.resolve().is_relative_to(root.resolve()):
        return path
    raise ValueError("APK path escapes the release directory")


def retained_commit(root: Path) -> str:
    releases = root / "releases"
    if root.is_symlink() or not root.is_dir() or releases.is_symlink() or not releases.is_dir():
        raise ValueError("invalid APK release directory")
    is_junction = getattr(os.path, "isjunction", lambda _: False)
    if is_junction(root) or is_junction(releases):
        raise ValueError("invalid APK junction")
    require_inside(root, releases)
    links = {name: read_link(root / name) for name in LINKS}
    match = PAIR.fullmatch(links["latest.apk"])
    if match is None or links["latest-client.apk"] != f"releases/{match[1]}-client.apk":
        raise ValueError("APK links do not point to the same versioned pair")
    for name in links.values():
        path = require_inside(root, root / name)
        if path.is_symlink() or not path.is_file() or path.stat().st_size == 0:
            raise ValueError("missing or invalid APK file")
        with ZipFile(path) as apk:
            expected = {"AndroidManifest.xml", "classes.dex"}
            if not expected.issubset(apk.namelist()) or apk.testzip() is not None:
                raise ValueError("invalid APK archive")
    # Catch an overlapping deployment between opening and verifying both files.
    if any(read_link(root / name) != target for name, target in links.items()):
        raise ValueError("active APK pair changed during verification")
    return match[1]


if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            raise ValueError("expected a single APK directory path")
        print(retained_commit(Path(sys.argv[1])))
    except (BadZipFile, OSError, RuntimeError, ValueError):
        print("No verified published Android APK pair", file=sys.stderr)
        raise SystemExit(1) from None
