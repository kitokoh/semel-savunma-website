#!/usr/bin/env python3
"""Offline, fail-closed release gate. Reads APKs and public pins, never keys."""
import argparse
import os
from pathlib import Path
import re
import stat
import subprocess
import sys

PACKAGES = {"STOCK": "com.semelsavunma.semel_stock", "CLIENT": "com.semelsavunma.client"}
HEX = re.compile(r"[0-9a-f]{64}\Z", re.ASCII)
PACKAGE_ROW = re.compile(r"^package: name='([A-Za-z0-9_.]+)' versionCode='([0-9]{1,10})'(?: |$)")


class Blocked(Exception):
    """Fixed diagnostic; never embed tool output or filesystem paths."""


def local_file(value, reason):
    if not value:
        raise Blocked(reason)
    path = Path(value).absolute()
    if not stat.S_ISREG(path.lstat().st_mode):
        raise Blocked(reason)
    return str(path)


def tool_output(tool, args, reason):
    try:
        result = subprocess.run(
            [tool, *args], check=True, stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            timeout=60, text=True, encoding="utf-8",
            env={**os.environ, "LC_ALL": "C"},
        )
    except (OSError, subprocess.SubprocessError, UnicodeError):
        raise Blocked(reason) from None
    return result.stdout


def apk_metadata(apk, expected_package, apksigner, aapt2, flavor):
    sign = tool_output(apksigner, ["verify", "-Werr", "--print-certs", apk],
                       f"{flavor}_SIGNATURE_UNVERIFIABLE")
    # SDK 37 names the signing scheme. Count all rows before allowing a label
    # so an unknown second signer cannot slip past a recognized certificate.
    signer_rows = [line for line in sign.splitlines() if "certificate SHA-256 digest:" in line]
    match = re.fullmatch(
        r"(?:Signer #1|V(?:2|3\.[01]) Signer:) certificate SHA-256 digest: ([0-9a-fA-F]{64})",
        signer_rows[0],
    ) if len(signer_rows) == 1 else None
    if not match:
        raise Blocked(f"{flavor}_UNEXPECTED_SIGNER_SET")
    cert = match[1].lower()

    badging = tool_output(aapt2, ["dump", "badging", apk], f"{flavor}_MANIFEST_UNVERIFIABLE")
    packages = [line for line in badging.splitlines() if line.startswith("package:")]
    match = PACKAGE_ROW.match(packages[0]) if len(packages) == 1 else None
    if not match or match[1] != expected_package or not 0 < int(match[2]) <= 2_100_000_000:
        raise Blocked(f"{flavor}_PACKAGE_OR_VERSION_INVALID")
    return cert, int(match[2])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build-tools", required=True, help="Explicit Android SDK build-tools directory")
    for flavor in PACKAGES:
        parser.add_argument(f"--{flavor.lower()}-baseline", required=True)
        parser.add_argument(f"--{flavor.lower()}-candidate", required=True)
    args = parser.parse_args(argv)
    try:
        apksigner = local_file(Path(args.build_tools) / "apksigner", "SDK_UNAVAILABLE")
        aapt2 = local_file(Path(args.build_tools) / "aapt2", "SDK_UNAVAILABLE")
        for flavor, package in PACKAGES.items():
            pin = os.environ.get(f"SEMEL_{flavor}_TRUSTED_CERT_SHA256", "").lower()
            if not HEX.fullmatch(pin):
                raise Blocked(f"{flavor}_TRUSTED_PIN_MISSING_OR_INVALID")
            before = local_file(getattr(args, f"{flavor.lower()}_baseline"), f"{flavor}_APK_UNAVAILABLE")
            after = local_file(getattr(args, f"{flavor.lower()}_candidate"), f"{flavor}_APK_UNAVAILABLE")
            base_cert, baseline_version = apk_metadata(before, package, apksigner, aapt2, flavor)
            cert, version = apk_metadata(after, package, apksigner, aapt2, flavor)
            if base_cert != pin:
                raise Blocked(f"{flavor}_BASELINE_UNEXPECTED_SIGNER")
            if cert != pin:
                raise Blocked(f"{flavor}_CANDIDATE_UNEXPECTED_SIGNER")
            if version <= baseline_version:
                raise Blocked(f"{flavor}_VERSION_NOT_NEWER")
    except Blocked as exc:
        print(f"SEMEL_ANDROID_UPDATE_BLOCKED {exc}")
        return 1
    except (OSError, ValueError):
        print("SEMEL_ANDROID_UPDATE_BLOCKED FILE_UNAVAILABLE")
        return 1
    print("SEMEL_ANDROID_UPDATE_READY")
    return 0


if __name__ == "__main__":
    sys.exit(main())
