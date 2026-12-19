#!/usr/bin/env python3
"""Persist non-secret release metadata in the production Compose env file."""

from __future__ import annotations

import argparse
import os
import re
import stat
import tempfile
from pathlib import Path


VERSION = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$")
COMMIT = re.compile(r"^[0-9a-f]{40}$")


def update_env_file(path: Path, version: str, commit: str) -> None:
    if not VERSION.fullmatch(version):
        raise ValueError("Invalid release version")
    if not COMMIT.fullmatch(commit):
        raise ValueError("Invalid release commit")
    if path.is_symlink() or not path.is_file():
        raise ValueError("Production env file must be a regular file")

    original = path.stat()
    lines = path.read_text(encoding="utf-8").splitlines()
    values = {
        "SITE_URL": "https://semelsavunma.com.tr",
        "APP_VERSION": version,
        "COMMIT_SHA": commit,
    }
    for key, value in values.items():
        matches = [index for index, line in enumerate(lines) if line.startswith(f"{key}=")]
        if len(matches) > 1:
            raise ValueError(f"Duplicate {key} entries in production env file")
        if matches:
            lines[matches[0]] = f"{key}={value}"
        else:
            lines.append(f"{key}={value}")

    content = "\n".join(lines) + "\n"
    descriptor, temporary_name = tempfile.mkstemp(prefix=".semel-env-", dir=path.parent)
    try:
        if hasattr(os, "fchmod"):
            os.fchmod(descriptor, stat.S_IMODE(original.st_mode))
        if hasattr(os, "fchown"):
            try:
                os.fchown(descriptor, original.st_uid, original.st_gid)
            except PermissionError:
                if original.st_uid != os.geteuid() or original.st_gid != os.getegid():
                    raise
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as temporary:
            temporary.write(content)
            temporary.flush()
            os.fsync(temporary.fileno())
        os.replace(temporary_name, path)
        if os.name == "posix":
            directory_fd = os.open(path.parent, os.O_RDONLY)
            try:
                os.fsync(directory_fd)
            finally:
                os.close(directory_fd)
    except BaseException:
        try:
            os.close(descriptor)
        except OSError:
            pass
        try:
            os.unlink(temporary_name)
        except FileNotFoundError:
            pass
        raise


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    parser.add_argument("commit")
    parser.add_argument("--file", type=Path, default=Path("/opt/semel/.env"))
    args = parser.parse_args()
    update_env_file(args.file, args.version, args.commit)
    print("Production URL and release metadata updated.")


if __name__ == "__main__":
    main()
