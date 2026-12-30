"""Fictive fixtures only: no real APK, no network, no server."""
import importlib.util
import os
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile

SPEC = importlib.util.spec_from_file_location(
    "check_retained_apks", Path(__file__).with_name("check-retained-apks.py")
)
checker = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(checker)

FIRST = "a" * 40
SECOND = "b" * 40


def symlinks_allowed(root: Path) -> bool:
    """A file symbolic link is the only shape the checker accepts."""
    probe = root / "probe-target"
    probe.write_bytes(b"fixture")
    link = root / "probe-link"
    try:
        os.symlink(probe.name, link)
        return link.is_symlink() and os.readlink(link) == probe.name
    except (OSError, NotImplementedError):
        return False
    finally:
        if link.is_symlink():
            link.unlink()
        probe.unlink()


class RetainedApkTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "releases").mkdir()
        self.sha = FIRST

    def archive(self, name, complete=True):
        with ZipFile(self.root / "releases" / name, "w") as apk:
            apk.writestr("AndroidManifest.xml", "fixture")
            if complete:
                apk.writestr("classes.dex", "fixture")

    def publish(self, label, target=None, complete=True):
        basename = f"{self.sha}{label}.apk"
        self.archive(basename, complete)
        (self.root / f"latest{label}.apk").symlink_to(target or ("releases/" + basename))

    def pair(self):
        self.publish("")
        self.publish("-client")

    def link(self, label, target):
        path = self.root / f"latest{label}.apk"
        path.unlink()
        path.symlink_to(target)

    def require_links(self):
        if not symlinks_allowed(self.root):
            self.skipTest("symbolic links unavailable for this user on this platform")

    # --- Cas nominal -----------------------------------------------------

    def test_two_verified_pairs_print_their_own_revision(self):
        self.require_links()
        self.pair()
        self.assertEqual(checker.retained_commit(self.root), FIRST)
        # A second complete pair in the history stays untouched and both
        # revisions remain independently readable.
        for suffix in ("", "-client"):
            self.archive(SECOND + suffix + ".apk")
        self.assertEqual(checker.retained_commit(self.root), FIRST)
        self.link("", f"releases/{SECOND}.apk")
        self.link("-client", f"releases/{SECOND}-client.apk")
        self.assertEqual(checker.retained_commit(self.root), SECOND)
        self.assertEqual(
            sorted(p.name for p in (self.root / "releases").iterdir()),
            sorted([
                FIRST + ".apk", FIRST + "-client.apk",
                SECOND + ".apk", SECOND + "-client.apk",
            ]),
        )

    # --- Paire incomplète ------------------------------------------------

    def test_first_release_has_no_pair_and_missing_client_artifact_is_refused(self):
        self.require_links()
        with self.assertRaises(OSError):
            checker.retained_commit(self.root)
        self.publish("")
        with self.assertRaises(OSError):
            checker.retained_commit(self.root)
        self.publish("-client")
        (self.root / "releases" / (self.sha + "-client.apk")).unlink()
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    def test_archive_without_dex_is_not_an_apk(self):
        self.require_links()
        self.publish("")
        self.publish("-client", complete=False)
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    # --- Lien cassé ------------------------------------------------------

    @unittest.skipIf(os.name == "nt", "Backslash is a separator on Windows")
    def test_linux_backslash_is_not_a_release_directory(self):
        self.require_links()
        self.pair()
        self.link("", "releases" + chr(92) + FIRST + ".apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    def test_broken_link_target_is_refused(self):
        self.require_links()
        self.pair()
        (self.root / "releases" / (self.sha + "-client.apk")).unlink()
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)
        self.link("-client", f"releases/{'c' * 40}-client.apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    def test_a_link_is_not_a_regular_file_and_must_not_be_a_second_hop(self):
        self.require_links()
        self.pair()
        path = self.root / "releases" / (self.sha + "-client.apk")
        path.unlink()
        path.symlink_to(self.sha + ".apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    # --- Cible hors répertoire -------------------------------------------

    def test_mismatched_revision_or_target_outside_the_release_directory(self):
        self.require_links()
        self.publish("")
        self.publish("-client", target=f"releases/{SECOND}-client.apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)
        outside = self.root.parent / "unverified-unrelated.apk"
        outside.write_bytes(b"fixture")
        self.addCleanup(outside.unlink, True)
        self.link("-client", str(outside))
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)
        self.link("-client", "../unverified-unrelated.apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    # --- Fichier vide ----------------------------------------------------

    def test_empty_apk_is_refused(self):
        self.require_links()
        self.pair()
        (self.root / "releases" / (self.sha + "-client.apk")).write_bytes(b"")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)
        (self.root / "releases" / (self.sha + ".apk")).write_bytes(b"")
        self.archive(self.sha + "-client.apk")
        with self.assertRaises(ValueError):
            checker.retained_commit(self.root)

    # --- APK orpheline ---------------------------------------------------

    def test_orphan_apk_is_left_in_place_and_does_not_change_the_revision(self):
        self.require_links()
        self.pair()
        orphan = self.root / "releases" / (SECOND + ".apk")
        orphan.write_bytes(b"fixture-orphan")
        self.assertEqual(checker.retained_commit(self.root), FIRST)
        self.assertTrue(orphan.is_file())
        self.assertEqual(orphan.read_bytes(), b"fixture-orphan")

    # --- Vérification croisée --------------------------------------------

    def test_pair_changed_during_verification_is_refused(self):
        self.require_links()
        self.pair()
        self.archive(SECOND + ".apk")
        self.archive(SECOND + "-client.apk")
        original = checker.read_link
        calls = {"count": 0}

        def moving(path):
            target = original(path)
            if path.name == "latest-client.apk":
                calls["count"] += 1
                if calls["count"] == 2:
                    return f"releases/{SECOND}-client.apk"
            return target

        checker.read_link = moving
        try:
            with self.assertRaises(ValueError):
                checker.retained_commit(self.root)
        finally:
            checker.read_link = original


class LinklessEnvironmentTests(unittest.TestCase):
    """On a host where the user cannot create a symbolic link, the checker
    must still refuse a non-link instead of accepting a copy."""

    def test_regular_file_in_place_of_a_link_is_refused(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "releases").mkdir()
            sha = FIRST
            for suffix in ("", "-client"):
                with ZipFile(root / "releases" / f"{sha}{suffix}.apk", "w") as apk:
                    apk.writestr("AndroidManifest.xml", "fixture")
                    apk.writestr("classes.dex", "fixture")
                (root / f"latest{suffix}.apk").write_bytes(b"regular file")
            with self.assertRaises((OSError, ValueError)):
                checker.retained_commit(root)


if __name__ == "__main__":
    unittest.main()
