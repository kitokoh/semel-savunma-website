import copy
from datetime import datetime, timedelta, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

SCRIPT = Path(__file__).with_name("plan-semel-retention.py")
spec = importlib.util.spec_from_file_location("planner", SCRIPT)
planner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(planner)
NOW = datetime(2026, 12, 20, 18, 0, tzinfo=timezone.utc)
WEB, PREV1, PREV2, WEB_OLD, WEB_UNKNOWN, STOPPED, CANDIDATE, ROLLBACK = [digit * 40 for digit in "abcd1234"]
ACTIVE_APK, FALLBACK_APK, OLD_APK, UNKNOWN_APK = [digit * 40 for digit in "ef56"]
SOURCE_HASH = "7" * 64


def date(minutes=0):
    return (NOW + timedelta(minutes=minutes)).isoformat().replace("+00:00", "Z")


def record(plan, kind, sha):
    return next(item for item in plan["entries"] if item["kind"] == kind and item["sha"] == sha)


class RetentionTest(unittest.TestCase):
    def setUp(self):
        self.scratch = tempfile.TemporaryDirectory()
        self.addCleanup(self.scratch.cleanup)
        self.root = Path(self.scratch.name) / "semel-fixture"
        self.releases = self.root / "releases"
        self.mobile = self.root / "downloads/mobile"
        self.apk_home = self.mobile / "releases"
        self.releases.mkdir(parents=True)
        self.apk_home.mkdir(parents=True)
        for sha in (WEB, PREV1, PREV2, WEB_OLD, WEB_UNKNOWN, STOPPED, CANDIDATE, ROLLBACK):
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
            "references": {
                "running": [f"/opt/semel/releases/{WEB}/Caddyfile.production"],
                "stopped": [f"/opt/semel/releases/{STOPPED}/scripts/mail_bridge.py"],
                "candidate": [f"/opt/semel/releases/{CANDIDATE}"],
                "rollback": [f"/opt/semel/releases/{ROLLBACK}"],
            },
            "release_receipts": {},
            "apk_receipts": {},
        }
        for age, sha, active in [(0, WEB, ACTIVE_APK), (-10, PREV1, ACTIVE_APK), (-20, PREV2, FALLBACK_APK),
                                 (-60, WEB_OLD, OLD_APK), (-90, STOPPED, FALLBACK_APK),
                                 (-100, CANDIDATE, FALLBACK_APK), (-110, ROLLBACK, FALLBACK_APK)]:
            self.evidence["release_receipts"][sha] = {
                "healthy_at": date(age), "apk_sha": active, "source_sha256": SOURCE_HASH,
                "restored_source_sha256": SOURCE_HASH, "restored_commit": sha,
            }
        for age, sha in [(0, ACTIVE_APK), (-20, FALLBACK_APK), (-60, OLD_APK)]:
            calculated = {}
            for flavor in ("stock", "client"):
                file = self.apk_home / (sha + ("-client" if flavor == "client" else "") + ".apk")
                with ZipFile(file, "w") as archive:
                    archive.writestr("AndroidManifest.xml", "fake fixture only")
                    archive.writestr("classes.dex", flavor + sha)
                calculated[flavor] = hashlib.sha256(file.read_bytes()).hexdigest()
            self.evidence["apk_receipts"][sha] = {
                "verified_at": date(age), "stock_sha256": calculated["stock"], "client_sha256": calculated["client"],
                "recovered_stock_sha256": calculated["stock"], "recovered_client_sha256": calculated["client"],
            }
        (self.apk_home / (UNKNOWN_APK + ".apk")).write_text("unknown synthetic file")

    def plan(self):
        return planner.plan(self.root, self.evidence, NOW)

    def assertBlocked(self, reason):
        with self.assertRaisesRegex(planner.Blocked, "^" + reason + "$"):
            self.plan()

    def test_protects_active_two_previous_stopped_candidate_rollback_and_all_apk_history(self):
        result = self.plan()
        self.assertEqual((result["current_release"], result["latest_apk_pair"]), (WEB, ACTIVE_APK))
        self.assertEqual(result["status"], "review_only")
        self.assertFalse(result["apply_supported"])
        self.assertIn("current", record(result, "web_release", WEB)["reasons"])
        for sha in (PREV1, PREV2):
            self.assertIn("prior_verified_healthy", record(result, "web_release", sha)["reasons"])
        for sha, reason in [(STOPPED, "stopped"), (CANDIDATE, "candidate"), (ROLLBACK, "rollback")]:
            self.assertIn(reason, record(result, "web_release", sha)["reasons"])
        self.assertIn("source_recovery_not_proven", record(result, "web_release", WEB_UNKNOWN)["reasons"])
        eligible = [entry for entry in result["entries"] if entry["decision"] == "review_only"]
        self.assertEqual([(entry["kind"], entry["sha"]) for entry in eligible], [("web_release", WEB_OLD)])
        self.assertEqual(result["estimated_allocated_bytes_for_review"], eligible[0]["allocated_bytes"])
        self.assertGreater(eligible[0]["apparent_bytes"], 0)
        historical = [entry for entry in result["entries"] if entry["kind"] == "apk_pair"]
        self.assertEqual(len(historical), 4)
        self.assertTrue(all(entry["decision"] == "keep" and "owner_hold_all_apk_history" in entry["reasons"] for entry in historical))
        self.assertIn("verified_fallback_pair", record(result, "apk_pair", FALLBACK_APK)["reasons"])
        self.assertIn("no_independent_pair_verification_in_this_plan", record(result, "apk_pair", UNKNOWN_APK)["reasons"])

    def test_database_health_or_web_retained_mismatches_are_global_blockers(self):
        original = copy.deepcopy(self.evidence)
        for key, value, reason in (
            ("db_status", "unreachable", "database_health_not_ok"),
            ("active_release_sha", PREV1, "active_release_health_mismatch"),
            ("retained_apk_sha", OLD_APK, "retained_apk_revision_mismatch"),
        ):
            self.evidence = copy.deepcopy(original)
            self.evidence["health"][key] = value
            self.assertBlocked(reason)

    def test_invalid_or_missing_symlinks_and_bad_current_pair_are_global_blockers(self):
        (self.mobile / "latest-client.apk").unlink()
        self.assertBlocked("missing_active_symlink")
        (self.mobile / "latest-client.apk").symlink_to(f"releases/{OLD_APK}-client.apk")
        self.assertBlocked("invalid_active_targets")
        (self.mobile / "latest-client.apk").unlink()
        (self.mobile / "latest-client.apk").symlink_to(f"releases/{ACTIVE_APK}-client.apk")
        (self.apk_home / (ACTIVE_APK + ".apk")).write_text("not an APK")
        self.evidence["apk_receipts"][ACTIVE_APK]["stock_sha256"] = hashlib.sha256(b"not an APK").hexdigest()
        self.assertBlocked("latest_pair_unverified")

    def test_empty_or_partial_sha_folders_are_not_healthy_or_reviewable(self):
        (self.releases / WEB_OLD / "scripts/rollout.sh").unlink()
        self.assertEqual(record(self.plan(), "web_release", WEB_OLD)["decision"], "keep")
        (self.releases / WEB / "docker-compose.production.yml").unlink()
        self.assertBlocked("current_release_missing_or_unsafe")

    def test_transfer_state_stale_evidence_and_untrusted_caller_inventory_are_blocked(self):
        staged = self.releases / (WEB_OLD + ".tar.gz")
        staged.write_text("partial transport fixture")
        self.assertBlocked("release_switch_or_transfer_present")
        staged.unlink()
        (self.mobile / "latest.apk.restore").symlink_to("broken-but-still-active-rollback-marker")
        self.assertBlocked("apk_switch_or_restore_present")
        (self.mobile / "latest.apk.restore").unlink()
        self.evidence["deployment_idle"] = False
        self.assertBlocked("deployment_not_confirmed_idle")
        self.evidence["deployment_idle"] = True
        self.evidence["captured_at"] = date(-6)
        self.assertBlocked("stale_or_future_evidence")
        self.evidence["captured_at"] = date()
        self.evidence["complete"].remove("containers")
        self.assertBlocked("incomplete_reference_inventory")

    def test_outside_or_unrecognized_references_block_and_broad_bind_protects_every_release(self):
        self.evidence["references"]["rollback"].append("/etc/fixture-outside")
        self.assertBlocked("reference_outside_semel_owned_scope")
        self.evidence["references"]["rollback"] = [f"/opt/semel/releases/{'8' * 40}"]
        self.assertBlocked("unknown_rollback_or_bind_reference")
        self.evidence["references"]["rollback"] = ["/opt/semel/releases"]
        result = self.plan()
        self.assertEqual(result["estimated_allocated_bytes_for_review"], 0)
        self.assertIn("rollback_whole_web_mount", record(result, "web_release", WEB_OLD)["reasons"])

    def test_unknown_recoverability_and_nested_mounts_never_generate_review(self):
        old = self.evidence["release_receipts"][WEB_OLD]
        old["restored_source_sha256"] = "8" * 64
        self.assertIn("source_recovery_not_proven", record(self.plan(), "web_release", WEB_OLD)["reasons"])
        old["restored_source_sha256"] = SOURCE_HASH
        pair_receipt = self.evidence["apk_receipts"][OLD_APK]
        pair_receipt["recovered_client_sha256"] = None
        self.assertIn("associated_apk_recovery_not_proven", record(self.plan(), "web_release", WEB_OLD)["reasons"])
        pair_receipt["recovered_client_sha256"] = pair_receipt["client_sha256"]
        external_fixture = self.root.parent / "outside"
        external_fixture.mkdir()
        (external_fixture / "not-to-scan").write_text("synthetic protected fixture")
        (self.releases / WEB_OLD / "unsafe-link").symlink_to(external_fixture)
        result = self.plan()
        self.assertEqual(record(result, "web_release", WEB_OLD)["decision"], "keep")
        self.assertTrue((external_fixture / "not-to-scan").is_file())
        (self.releases / WEB_OLD / "unsafe-link").unlink()
        target = self.releases / WEB_OLD / "backups"
        target.mkdir()
        (target / "never-read").write_text("not part of inventory")
        with patch.object(planner, "mount_paths", return_value={str(target)}):
            self.assertEqual(record(self.plan(), "web_release", WEB_OLD)["decision"], "keep")

    def test_post_scan_mutation_refuses_instead_of_stale_recommendation(self):
        original = planner.verified_pair

        def concurrent(*args):
            result = original(*args)
            (self.releases / WEB_OLD / "changed-during-plan").write_text("fixture")
            return result

        with patch.object(planner, "verified_pair", side_effect=concurrent):
            self.assertBlocked("filesystem_changed_during_planning")

    def test_a_slow_read_cannot_reuse_expired_idle_evidence(self):
        with patch.object(planner.time, "monotonic", side_effect=[0, 301]):
            self.assertBlocked("evidence_expired_during_planning")

    def test_ties_protected_without_guessing_and_missing_fallback_preserves_apks(self):
        self.evidence["release_receipts"][WEB_OLD]["healthy_at"] = self.evidence["release_receipts"][PREV2]["healthy_at"]
        for sha in (FALLBACK_APK, OLD_APK):
            self.evidence["apk_receipts"].pop(sha)
        result = self.plan()
        self.assertEqual(result["estimated_allocated_bytes_for_review"], 0)
        self.assertIn("prior_verified_healthy", record(result, "web_release", WEB_OLD)["reasons"])
        self.assertIn("no_verified_fallback_identified", record(result, "apk_pair", OLD_APK)["reasons"])

    def test_cli_has_no_apply_and_does_not_echo_untrusted_evidence(self):
        run = subprocess.run(["python3", str(SCRIPT), "--root", str(self.root)],
                             input=b'{"schema":1,"schema":2,"token":"never print"}', capture_output=True, check=False)
        self.assertEqual(run.returncode, 2)
        self.assertEqual(json.loads(run.stdout)["reason"], "duplicate_evidence_fields")
        self.assertNotIn(b"never print", run.stdout)
        forbidden = subprocess.run(["python3", str(SCRIPT), "--root", str(self.root), "--apply"],
                                   input=b"{}", capture_output=True, check=False)
        self.assertEqual(forbidden.returncode, 2)
        self.assertIn(b"unrecognized arguments: --apply", forbidden.stderr)


if __name__ == "__main__":
    unittest.main()
