import datetime as dt
import importlib.util
import json
import subprocess
from pathlib import Path
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("freshness", Path(__file__).with_name("check-backup-freshness.py"))
freshness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(freshness)
NOW = dt.datetime(2026, 12, 28, 12, tzinfo=dt.timezone.utc)
RECENT = "semel-20261227T092300Z"
NEW = "semel-20261228T092300Z"
OLD = "semel-20261225T092300Z"


def row(tag, dataset, run="aBc12345"):
    return {"id": "a" * 64, "hostname": "semel-production",
            "tags": [tag], "paths": [f"/opt/semel/backup/run.{run}/{dataset}"],
            "time": freshness.tag_date(tag).isoformat()}


class Freshness(unittest.TestCase):
    def test_pair(self):
        result = freshness.summarize([row(RECENT, "database")], [row(RECENT, "media")], NOW)
        self.assertEqual(result["state"], "fresh")
        self.assertEqual(result["last_pair_utc"], "2026-12-27T09:23:00Z")
        self.assertEqual(result["scope"], "snapshot_metadata_only")

    def test_partial_does_not_refresh_age(self):
        db = [row(RECENT, "database"), row(NEW, "database")]
        report = freshness.summarize(db, [row(RECENT, "media")], NOW)
        self.assertEqual(report["state"], "partial")
        self.assertEqual(report["last_pair_utc"], "2026-12-27T09:23:00Z")
        self.assertTrue(report["newer_unpaired"])

    def test_stale_after_blocked_runs(self):
        report = freshness.summarize([row(OLD, "database"), row(NEW, "database")],
                                     [row(OLD, "media")], NOW)
        self.assertEqual(report["state"], "stale")
        self.assertGreater(report["age_seconds"], 36 * 3600)

    def test_exact_freshness_boundary(self):
        now = freshness.tag_date(RECENT) + dt.timedelta(hours=36)
        report = freshness.summarize([row(RECENT, "database")], [row(RECENT, "media")], now)
        self.assertEqual(report["state"], "stale")

    def test_missing_pair(self):
        self.assertEqual(freshness.summarize([row(NEW, "database")], [], NOW)["state"], "missing")

    def test_new_pair_restores_freshness(self):
        report = freshness.summarize([row(OLD, "database"), row(NEW, "database")],
                                     [row(OLD, "media"), row(NEW, "media")], NOW)
        self.assertEqual(report["state"], "fresh")
        self.assertFalse(report["newer_unpaired"])

    def test_expected_tag_and_staging_dir_must_match_current_pair(self):
        database = [row(RECENT, "database"), row(NEW, "database")]
        media = [row(RECENT, "media"), row(NEW, "media")]
        self.assertTrue(freshness.summarize(database, media, NOW, expected_tag=NEW,
                                           expected_run="run.aBc12345")["expected_pair"])
        for tag, run in ((RECENT, "run.aBc12345"), (NEW, "run.zBc12345")):
            self.assertFalse(freshness.summarize(database, media, NOW, expected_tag=tag,
                                               expected_run=run)["expected_pair"])
        self.assertFalse(freshness.summarize(database, [row(RECENT, "media")], NOW,
                                            expected_tag=NEW, expected_run="run.aBc12345")["expected_pair"])
        with self.assertRaises(ValueError):
            freshness.summarize(database, media, NOW, expected_tag=NEW)

    def test_coverage_counts_distinct_paired_days_including_today(self):
        older = "semel-20261128T092300Z"  # Outside trailing 30 calendar days
        same_day = "semel-20261228T102300Z"
        db = [row(t, "database") for t in (older, RECENT, NEW, same_day)]
        media = [row(t, "media") for t in (older, RECENT, NEW, same_day)]
        report = freshness.summarize(db, media, NOW)
        self.assertEqual(report["paired_utc_days_last_30"], 2)
        self.assertEqual(report["target_utc_days"], 30)
        self.assertIsNone(report["expected_pair"])

    def test_unknown_snapshot_on_target_host_blocks_retention(self):
        other = {**row(NEW, "media"), "tags": ["manual"]}
        with self.assertRaises(ValueError):
            freshness.summarize([row(NEW, "database")], [row(NEW, "media"), other], NOW)

    def test_cli_refuses_expected_current_pair_missing_without_leaking_names(self):
        with patch.object(freshness, "inspect", return_value={"state": "fresh", "expected_pair": False}):
            with patch.object(freshness.sys, "argv", ["check", "--database-repo", "private/database",
                    "--media-repo", "private/media", "--expected-tag", NEW, "--expected-run", "run.aBc12345"]):
                with patch("builtins.print") as emit:
                    self.assertEqual(freshness.main(), 2)
                    self.assertNotIn("private", str(emit.call_args))
        with patch.object(freshness, "inspect", side_effect=ValueError("private provider failure")):
            with patch.object(freshness.sys, "argv", ["check", "--database-repo", "private/database",
                    "--media-repo", "private/media"]):
                with patch("builtins.print") as emit:
                    self.assertEqual(freshness.main(), 1)
                    self.assertEqual(json.loads(emit.call_args.args[0])["state"], "unavailable")
                    self.assertNotIn("private", str(emit.call_args))

    def test_snapshot_summary_rejects_empty_or_invalid_totals(self):
        for key in ("total_files_processed", "total_bytes_processed"):
            for bad in (0, None, False, -1, "private-name"):
                with self.subTest(key=key, bad=bad), self.assertRaises(ValueError):
                    database = {**row(NEW, "database"), "summary": {key: bad}}
                    freshness.summarize([database], [row(NEW, "media")], NOW)
        # Deduplication may add zero *new* bytes to a valid backup.
        archive = {**row(NEW, "media"), "summary": {
            "data_added": 0, "total_files_processed": 1, "total_bytes_processed": 512,
        }}
        self.assertEqual(freshness.summarize([row(NEW, "database")], [archive], NOW)["state"], "fresh")

    def test_private_cli_partial_then_recovery(self):
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as private:
            args = ["check", "--database-repo", private + "/database", "--media-repo", private + "/media"]
            for db, media, expected_state, code in (
                ([], [], "missing", 2),
                ([OLD], [OLD], "stale", 2),
                ([RECENT, NEW], [RECENT], "partial", 2),
                ([RECENT, NEW], [RECENT, NEW], "fresh", 0),
            ):
                report = freshness.summarize([row(t, "database") for t in db], [row(t, "media") for t in media], NOW)
                with patch.object(freshness.sys, "argv", args), patch.object(
                        freshness, "inspect", return_value=report), patch("builtins.print") as emit:
                    self.assertEqual(freshness.main(), code)
                    self.assertEqual(json.loads(emit.call_args.args[0])["state"], expected_state)
                    self.assertNotIn(private, emit.call_args.args[0])
                    self.assertNotIn("aBc12345", emit.call_args.args[0])

    def test_wrong_host_ignored(self):
        other = {**row(NEW, "media"), "hostname": "other"}
        self.assertEqual(freshness.summarize([row(NEW, "database")], [other], NOW)["state"], "missing")

    def test_duplicate_wrong_path_or_different_staging_fails_closed(self):
        db = [row(NEW, "database")]
        for bad in ([row(NEW, "media")] * 2, [row(NEW, "database")], [row(NEW, "media", "other123")]):
            with self.assertRaises(ValueError):
                freshness.summarize(db, bad, NOW)

    def test_future_or_invalid_timestamp_rejected(self):
        future = "semel-20261229T092300Z"
        for invalid in (row(future, "media"), {**row(NEW, "media"), "time": "2026-12-28T09:00:00Z"}):
            with self.assertRaises(ValueError):
                freshness.summarize([row(NEW, "database")], [invalid], NOW)

    def test_repo_paths_and_distinct_ids(self):
        def fake(repo, *args):
            self.assertEqual(args, ("cat", "config"))
            return {"id": "a" * 64, "version": 2}
        for first, second in (("test/database", "other/media"), ("test/database", "test/media")):
            with self.assertRaises(ValueError):
                freshness.inspect(first, second, fake)

    def test_queries_are_read_only_and_no_cache(self):
        with patch.object(freshness.subprocess, "run") as run:
            run.return_value.stdout = b'[]'
            self.assertEqual(freshness.restic_json("fixture", "snapshots", "--json"), [])
            self.assertEqual(run.call_args.args[0], ["restic", "--no-lock", "--no-cache", "-r", "fixture",
                                                  "snapshots", "--json"])
            self.assertEqual(run.call_args.kwargs["stderr"], subprocess.DEVNULL)

    def test_inspect_checks_both_metadata_sets(self):
        calls = []
        def fake(repo, *args):
            calls.append((repo, args))
            if args == ("cat", "config"):
                return {"id": ("a" if repo.endswith("database") else "b") * 64, "version": 2}
            self.assertEqual(args, ("snapshots", "--json"))
            return []
        report = freshness.inspect("fixture/database", "fixture/media", fake)
        self.assertEqual(report["state"], "missing")
        self.assertEqual(len(calls), 4)


if __name__ == "__main__":
    unittest.main()
