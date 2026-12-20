#!/usr/bin/env python3
"""Print the immutable source revision of the verified, published APK pair."""
import re
import sys
from pathlib import Path
from zipfile import BadZipFile, ZipFile


def retained_commit(root: Path) -> str:
    releases = root / "releases"
    if root.is_symlink() or not root.is_dir() or releases.is_symlink() or not releases.is_dir():
        raise ValueError("invalid APK release directory")
    stock = (root / "latest.apk").readlink().as_posix()
    client = (root / "latest-client.apk").readlink().as_posix()
    match = re.fullmatch(r"releases/([0-9a-f]{40})\.apk", stock)
    if match is None or client != f"releases/{match[1]}-client.apk":
        raise ValueError("APK links do not point to the same versioned pair")
    for name in (stock, client):
        path = root / name
        if path.is_symlink() or not path.is_file() or path.stat().st_size == 0:
            raise ValueError("missing or invalid APK file")
        with ZipFile(path) as apk:
            expected = {"AndroidManifest.xml", "classes.dex"}
            if not expected.issubset(apk.namelist()) or apk.testzip() is not None:
                raise ValueError("invalid APK archive")
    # Catch an overlapping deployment between opening and verifying both files.
    if (root / "latest.apk").readlink().as_posix() != stock or (root / "latest-client.apk").readlink().as_posix() != client:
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
