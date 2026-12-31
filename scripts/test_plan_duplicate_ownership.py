"""Fictive fixtures: the review total never counts the same bytes twice."""
from datetime import datetime, timedelta, timezone
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

SCRIPT = Path(__file__).with_name("plan-semel-retention.py")
spec = importlib.util.spec_from_file_location("planner_duplicates", SCRIPT)
planner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(planner)

NOW = datetime(2026, 12, 20, 18, 0, tzinfo=timezone.utc)
WEB, PREV1, PREV2, WEB_OLD = [digit * 40 for digit in "abcd"]
ACTIVE_APK, FALLBACK_APK, OLD_APK = [digit * 40 for digit in "123"]
SOURCE_HASH = "7" * 64


def date(minutes=0):
    return (NOW + timedelta(minutes=minutes)).isoformat().replace("+00:00", "Z")


class DuplicateOwnershipTest(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.root = Path(scratch.name) / "semel-fixture"
        self.releases = self.root / "releases"
        self.mobile = self.root / "downloads/mobile"
        self.apk_home = self.mobile / "releases"
        self.releases.mkdir(parents=True)
        self.apk_home.mkdir(parents=True)
        for sha in (WEB, PREV1, PREV2, WEB_OLD):
            source = self.releases / sha
            source.mkdir()
            (source / "docker-compose.production.yml").write_text("fixture only\n")
            (source / "scripts").mkdir()
            (source / "scripts/rollout.sh").write_text("fixture only\n")
        (self.root / "current").symlink_to(f"/opt/semel/releases/{WEB}")
        (self.mobile / "latest.apk").symlink_to(f"releases/{ACTIVE_APK}.apk")
        (self.mobile / "latest-client.apk").symlink_to(f"releases/{ACTIVE_APK}-client.apk")
        self.evidence = {
            "schema": 1, "captured_at": date(), "deployment_idle": True,
            "complete": ["deploys", "containers", "staged", "rollback"],
            "health": {"active_release_sha": WEB, "db_status": "ok", "retained_apk_sha": ACTIVE_APK},
            "references": {"running": [], "stopped": [], "candidate": [], "rollback": []},
            "release_receipts": {},
            "apk_receipts": {},
        }
        for age, sha, apk in [(0, WEB, ACTIVE_APK), (-10, PREV1, ACTIVE_APK), (-20, PREV2, FALLBACK_APK),
                              (-60, WEB_OLD, OLD_APK)]:
            self.evidence["release_receipts"][sha] = {
                "healthy_at": date(age), "apk_sha": apk, "source_sha256": SOURCE_HASH,
                "restored_source_sha256": SOURCE_HASH, "restored_commit": sha,
            }
        for age, sha in [(0, ACTIVE_APK), (-20, FALLBACK_APK), (-60, OLD_APK)]:
            digests = {}
            for flavor in ("stock", "client"):
                name = sha + ("-client" if flavor == "client" else "") + ".apk"
                with ZipFile(self.apk_home / name, "w") as archive:
                    archive.writestr("AndroidManifest.xml", "fixture only")
                    archive.writestr("classes.dex", flavor + sha)
                digests[flavor] = hashlib.sha256((self.apk_home / name).read_bytes()).hexdigest()
            self.evidence["apk_receipts"][sha] = {
                "verified_at": date(age), "stock_sha256": digests["stock"], "client_sha256": digests["client"],
                "recovered_stock_sha256": digests["stock"], "recovered_client_sha256": digests["client"],
            }

    def plan(self):
        return planner.plan(self.root, self.evidence, NOW)

    def entry(self, result, kind, sha):
        return next(item for item in result["entries"] if item["kind"] == kind and item["sha"] == sha)

    def test_each_review_byte_is_counted_once(self):
        result = self.plan()
        review = [item for item in result["entries"] if item["decision"] == "review_only"]
        self.assertEqual([(item["kind"], item["sha"]) for item in review], [("web_release", WEB_OLD)])
        self.assertEqual(result["estimated_allocated_bytes_for_review"], review[0]["allocated_bytes"])
        # Aucun APK n'entre dans le total de revue, même avec une preuve complète.
        self.assertFalse([item for item in review if item["kind"] == "apk_pair"])
        self.assertGreater(sum(item["allocated_bytes"] for item in result["entries"]
                               if item["kind"] == "apk_pair"), 0)
        self.assertNotIn("owner_hold_all_apk_history", [r for item in review for r in item["reasons"]])

    def test_a_hardlinked_release_cannot_be_proposed_for_review(self):
        # Un fichier partagé avec une autre arborescence rend le dossier ambigu :
        # le plan le conserve au lieu de proposer de retirer des octets partagés.
        shared = self.releases / WEB_OLD / "scripts" / "rollout.sh"
        other = self.releases / PREV2 / "scripts" / "rollout.sh"
        other.unlink()
        try:
            other.hardlink_to(shared)
        except (AttributeError, OSError):
            self.skipTest("hard links unavailable for this user on this platform")
        result = self.plan()
        self.assertEqual(self.entry(result, "web_release", WEB_OLD)["decision"], "keep")
        self.assertEqual(result["estimated_allocated_bytes_for_review"], 0)

    def test_the_cli_plan_is_json_and_read_only(self):
        import subprocess
        evidence = dict(self.evidence, captured_at=datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"))
        run = subprocess.run(["python3", str(SCRIPT), "--root", str(self.root)],
                             input=json.dumps(evidence).encode(), capture_output=True, check=False)
        self.assertEqual(run.returncode, 0, run.stdout)
        payload = json.loads(run.stdout)
        self.assertEqual(payload["mode"], "read_only")
        self.assertFalse(payload["apply_supported"])
        self.assertEqual(payload["status"], "review_only")


if __name__ == "__main__":
    unittest.main()
