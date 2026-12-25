import tempfile
import unittest
from pathlib import Path
from novatech_ai.preflight import (check_resources, check_config,
                                   check_backup_restore, rollback_plan)


class PreflightTest(unittest.TestCase):
    def test_resources_pass_on_sufficient_host(self):
        result = check_resources(meminfo={"MemTotal": 16384, "MemAvailable": 14000},
                                 disk_free_gb=40, cpus=4)
        self.assertTrue(result["ok"])

    def test_resources_fail_on_small_vds(self):
        result = check_resources(meminfo={"MemTotal": 4096, "MemAvailable": 3000},
                                 disk_free_gb=8, cpus=1)
        self.assertFalse(result["ok"])
        self.assertFalse(result["checks"]["ram_total_mb"]["ok"])
        self.assertFalse(result["checks"]["disk_free_gb"]["ok"])

    def test_config_rejects_weak_password_and_external_provider(self):
        bad = check_config({"POSTGRES_PASSWORD": "short",
                            "NOVATECH_PROVIDER": "external",
                            "NOVATECH_EXTERNAL_ENABLED": "true"})
        self.assertFalse(bad["ok"])
        self.assertIn("postgres_password_weak", bad["problems"])
        self.assertIn("external_provider_not_allowed_in_recette", bad["problems"])
        good = check_config({"POSTGRES_PASSWORD": "A" * 40})
        self.assertTrue(good["ok"])

    def test_backup_restore_requires_both(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "backup.dump"
            self.assertFalse(check_backup_restore(path, lambda: True)["ok"])
            path.write_bytes(b"fictional-dump")
            self.assertFalse(check_backup_restore(path, lambda: False)["ok"])
            self.assertTrue(check_backup_restore(path, lambda: True)["ok"])

    def test_rollback_plan_keeps_production_untouched(self):
        steps = rollback_plan()
        self.assertTrue(any("isolated" in s for s in steps))
        self.assertTrue(any("production" in s for s in steps))
