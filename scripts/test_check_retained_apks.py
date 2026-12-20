import importlib.util
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

SPEC = importlib.util.spec_from_file_location(
    "check_retained_apks", Path(__file__).with_name("check-retained-apks.py")
)
checker = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(checker)


class RetainedApkTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "releases").mkdir()
        self.sha = "a" * 40

    def publish(self, label, target=None, complete=True):
        basename = f"{self.sha}{label}.apk"
        with ZipFile(self.root / "releases" / basename, "w") as apk:
            apk.writestr("AndroidManifest.xml", "fixture")
            if complete:
                apk.writestr("classes.dex", "fixture")
        (self.root / f"latest{label}.apk").symlink_to(target or ("releases/" + basename))

    def test_verified_pair(self):
        self.publish("")
        self.publish("-client")
        self.assertEqual(checker.retained_commit(self.root), self.sha)

    def test_first_release_or_missing_client_artifact(self):
        with self.assertRaises(OSError):
            checker.retained_commit(self.root)
        self.publish("")
        self.publish("-client")
        (self.root / "releases" / (self.sha + "-client.apk")).unlink()
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    def test_mismatched_revision_or_outside_link(self):
        self.publish("")
        self.publish("-client", target=f"releases/{'b' * 40}-client.apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)
        link = self.root / "latest-client.apk"
        link.unlink()
        link.symlink_to("/tmp/unverified-unrelated.apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    def test_arbitrary_zip_or_destination_symlink_is_not_a_valid_apk(self):
        self.publish("")
        self.publish("-client", complete=False)
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)
        path = self.root / "releases" / (self.sha + "-client.apk")
        path.unlink()
        path.symlink_to(self.sha + ".apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)
