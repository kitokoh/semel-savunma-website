"""No real APKs, Android SDK, signature key, or network required."""
from pathlib import Path
import json
import os
import subprocess
import tempfile
import unittest


VERIFIER = Path(__file__).with_name("verify-android-update.py")
STOCK = "com.semelsavunma.semel_stock"
CLIENT = "com.semelsavunma.client"
PIN = "a" * 64
OTHER = "b" * 64

STUB = """#!/usr/bin/env python3
from pathlib import Path
import json, sys
f = json.loads(Path(sys.argv[-1]).read_text())
if Path(sys.argv[0]).name == "apksigner":
    assert sys.argv[1:-1] == ["verify", "-Werr", "--print-certs"]
    if f.get("invalid"):
        print("RAW_SDK_NOT_FOR_LOGGING", file=sys.stderr)
        sys.exit(2)
    print(f.get("label", "Signer #1"), "certificate SHA-256 digest:", f["signer"])
    if f.get("multiple"):
        print("Signer #2 certificate SHA-256 digest:", f["signer"])
else:
    assert sys.argv[1:-1] == ["dump", "badging"]
    print("package: name='%s' versionCode='%s' versionName='1.0'" % (f["package"], f["version"]))
    if f.get("ambiguous"):
        print("package: invalid duplicate")
"""


class AndroidUpdateTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for tool in ("apksigner", "aapt2"):
            path = self.root / tool
            path.write_text(STUB)
            path.chmod(0o700)
        for flavor, pkg in (("stock", STOCK), ("client", CLIENT)):
            for name, version in (("baseline", 15), ("candidate", 16)):
                (self.root / f"{flavor}-{name}.apk").write_text(json.dumps(
                    dict(package=pkg, signer=PIN, version=version)))
        self.env = {**os.environ, "SEMEL_STOCK_TRUSTED_CERT_SHA256": PIN,
                    "SEMEL_CLIENT_TRUSTED_CERT_SHA256": PIN}

    def alter(self, file, **changes):
        path = self.root / f"{file}.apk"
        path.write_text(json.dumps({**json.loads(path.read_text()), **changes}))

    def verify(self, expected, error=None):
        args = ["python3", "-B", str(VERIFIER), "--build-tools", str(self.root)]
        for flavor in ("stock", "client"):
            for name in ("baseline", "candidate"):
                args.extend((f"--{flavor}-{name}", str(self.root / f"{flavor}-{name}.apk")))
        result = subprocess.run(args, env=self.env, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, text=True, timeout=15)
        self.assertEqual(result.returncode, expected)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.strip(), ("SEMEL_ANDROID_UPDATE_READY" if expected == 0
                                                else f"SEMEL_ANDROID_UPDATE_BLOCKED {error}"))

    def test_accept_both_updated_package_ids_and_independent_pins(self):
        self.env["SEMEL_CLIENT_TRUSTED_CERT_SHA256"] = OTHER
        self.alter("client-baseline", signer=OTHER)
        self.alter("client-candidate", signer=OTHER)
        self.verify(0)

    def test_missing_or_broken_pins_never_fall_back(self):
        for pin in ("", "untrusted"):
            self.env["SEMEL_STOCK_TRUSTED_CERT_SHA256"] = pin
            self.verify(1, "STOCK_TRUSTED_PIN_MISSING_OR_INVALID")

    def test_baseline_and_candidate_with_same_unknown_certificate_are_rejected(self):
        self.alter("stock-baseline", signer=OTHER)
        self.alter("stock-candidate", signer=OTHER)
        self.verify(1, "STOCK_BASELINE_UNEXPECTED_SIGNER")

    def test_any_client_failure_blocks_pair(self):
        self.alter("client-candidate", signer=OTHER)
        self.verify(1, "CLIENT_CANDIDATE_UNEXPECTED_SIGNER")

    def test_unsigned_or_bad_signature_and_raw_error_privacy(self):
        self.alter("stock-candidate", invalid=True)
        self.verify(1, "STOCK_SIGNATURE_UNVERIFIABLE")

    def test_multiple_signers_rejected(self):
        self.alter("stock-candidate", multiple=True)
        self.verify(1, "STOCK_UNEXPECTED_SIGNER_SET")

    def test_older_and_sdk37_reports_use_the_same_pin(self):
        self.alter("stock-candidate", label="V3.0 Signer:")
        self.alter("client-baseline", label="V2 Signer:")
        self.alter("client-candidate", label="V3.1 Signer:")
        self.verify(0)
        self.alter("client-candidate", signer=OTHER)
        self.verify(1, "CLIENT_CANDIDATE_UNEXPECTED_SIGNER")

    def test_mixed_or_unknown_signer_rows_block(self):
        self.alter("stock-candidate", label="V3.0 Signer:", multiple=True)
        self.verify(1, "STOCK_UNEXPECTED_SIGNER_SET")
        self.alter("stock-candidate", label="V99 Signer:", multiple=False)
        self.verify(1, "STOCK_UNEXPECTED_SIGNER_SET")

    def test_cross_flavor_and_ambiguous_package_metadata_rejected(self):
        self.alter("stock-candidate", package=CLIENT)
        self.verify(1, "STOCK_PACKAGE_OR_VERSION_INVALID")
        self.alter("stock-candidate", package=STOCK, ambiguous=True)
        self.verify(1, "STOCK_PACKAGE_OR_VERSION_INVALID")

    def test_no_downgrade_or_equal_version(self):
        for version in (14, 15):
            self.alter("client-candidate", version=version)
            self.verify(1, "CLIENT_VERSION_NOT_NEWER")

    def test_bad_version_and_missing_sdk_block(self):
        self.alter("stock-candidate", version="2147483647")
        self.verify(1, "STOCK_PACKAGE_OR_VERSION_INVALID")
        (self.root / "apksigner").unlink()
        self.verify(1, "FILE_UNAVAILABLE")

    def test_symlink_inputs_rejected(self):
        path = self.root / "stock-candidate.apk"
        path.unlink()
        path.symlink_to(self.root / "client-candidate.apk")
        self.verify(1, "STOCK_APK_UNAVAILABLE")
