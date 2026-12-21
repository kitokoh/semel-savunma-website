import json
from pathlib import Path
import tempfile
import unittest

from android_manifests import APPS, prepare, receipt, stage_pair


class ManifestTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.public = self.root / "out"
        self.releases = self.root / "releases"
        self.releases.mkdir()
        self.current, self.next = "1" * 40, "2" * 40
        self.activate(self.current)

    def activate(self, sha):
        for suffix in ("", "-client"):
            link = self.root / f"latest{suffix}.apk"
            link.unlink(missing_ok=True)
            link.symlink_to(f"releases/{sha}{suffix}.apk")

    def stage(self, sha, build):
        paths = {"stock": self.releases / f"{sha}.apk", "client": self.releases / f"{sha}-client.apk"}
        for app, path in paths.items():
            path.write_text(app + sha)
        record = self.releases / f"{sha}.android.json"
        record.write_text(json.dumps(receipt(sha, build, paths)))
        return record

    def test_web_only_follows_active_signed_pair_without_leaking_release_data(self):
        self.stage(self.next, 231)
        prepare(self.root, self.public, self.next, True)
        self.activate(self.next)
        web = self.root / "next-web"
        prepare(self.root, web, self.next, False)
        for app, (package, pin) in APPS.items():
            entry = web / f"{app}.json"
            self.assertEqual(entry.read_bytes(), (self.public / entry.name).read_bytes())
            self.assertEqual(json.loads(entry.read_text()), dict(schema=1, package=package,
                                                                 versionCode=231, signerSha256=pin))
            shell = Path(__file__).with_name("sign-android.sh").read_text()
            self.assertIn(f"package={package}\n      pin={pin}", shell)

    def test_legacy_never_invents_metadata(self):
        prepare(self.root, self.public, self.current, False)
        self.assertEqual(list(self.public.iterdir()), [])
        with self.assertRaises(ValueError):
            prepare(self.root, self.public, self.next, True)

    def test_stage_checks_both_apks_before_publishing_and_refuses_collisions(self):
        folder = self.releases / f".incoming-{self.next}"
        folder.mkdir()
        files = {app: folder / f"semel-{app}-test.apk" for app in APPS}
        for app, file in files.items():
            file.write_text(app)
        (folder / "verified.android.json").write_text(json.dumps(receipt(self.next, 232, files)))
        files["client"].write_text("truncated")
        with self.assertRaises(ValueError):
            stage_pair(self.root, self.next)
        self.assertFalse((self.releases / f"{self.next}.apk").exists())
        files["client"].write_text("client")
        collision = self.releases / f"{self.next}.apk"
        collision.write_text("historical")
        with self.assertRaises(ValueError):
            stage_pair(self.root, self.next)
        self.assertEqual(collision.read_text(), "historical")
        collision.write_text("stock")
        stage_pair(self.root, self.next)
        self.assertFalse(folder.exists())
        prepare(self.root, self.public, self.next, True)
        self.assertTrue((self.public / "client.json").is_file())

    def test_tampered_package_or_record_fails_before_either_is_advertised(self):
        record = self.stage(self.next, 231)
        record.write_text(record.read_text().replace(APPS["stock"][1], "0" * 64))
        with self.assertRaises(ValueError):
            prepare(self.root, self.public, self.next, True)
        self.stage(self.next, 231)
        (self.releases / f"{self.next}-client.apk").write_bytes(b"other")
        with self.assertRaises(ValueError):
            prepare(self.root, self.public, self.next, True)
        self.assertEqual(list(self.public.iterdir()), [])

    def test_replaying_or_downgrading_or_crossing_links_is_blocked(self):
        self.stage(self.current, 231)
        for build in [230, 231]:
            self.stage(self.next, build)
            with self.assertRaises(ValueError):
                prepare(self.root, self.public, self.next, True)
        with self.assertRaises(ValueError):
            prepare(self.root, self.public, self.current, True)
        self.stage(self.next, 232)
        (self.root / "latest-client.apk").unlink()
        (self.root / "latest-client.apk").symlink_to(f"releases/{self.next}-client.apk")
        with self.assertRaises(ValueError):
            prepare(self.root, self.public, self.next, True)
