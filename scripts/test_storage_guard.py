import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location("guard", Path(__file__).with_name("semel-storage-guard.py"))
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)
history = [(str(i) * 40, "v2026.12.20-" + str(i)) for i in range(1, 10)]
active = history[0][0]
rev, tag = history[-1]
ident = "sha256:" + "a" * 64


class StorageGuard(unittest.TestCase):
    def setUp(self):
        self.image = {
            "Id": ident, "RepoTags": [], "RepoDigests": [],
            "Created": "2025-01-01T00:00:00Z",
            "Config": {"WorkingDir": "/app", "Entrypoint": ["docker-entrypoint.sh"],
                       "Cmd": ["node"], "Env": ["PNPM_HOME=/pnpm", "VITE_APP_VERSION=" + tag,
                                                "VITE_COMMIT_SHA=" + rev]},
        }

    def test_identified_build_only(self):
        self.assertEqual(guard.candidate(self.image, set(), dict(history), 1800000000)[1], ident)
        self.assertIsNone(guard.candidate(self.image, set(), {}, 1800000000))
        self.assertIsNone(guard.candidate(self.image, {ident}, dict(history), 1800000000))
        self.assertIsNone(guard.candidate(self.image, set(), dict(history), 1735689601))
        for key, value in [("RepoTags", ["semel-migrate:latest"]), ("RepoDigests", ["other@sha256:x"]),
                           ("Id", "invalid"), ("Config", {"Cmd": ["node", "dist/index.js"]})]:
            self.assertIsNone(guard.candidate({**self.image, key: value}, set(), dict(history), 1800000000))

    def test_retained_history(self):
        self.assertEqual(guard.protected_history(history, active), dict(history[3:]))
        for invalid in (history[:3], history[::-1], history + [history[1]]):
            with self.assertRaises(RuntimeError):
                guard.protected_history(invalid, active)

    def test_bound_and_read_only_check(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for sha, _ in history:
                release = root / "releases" / sha
                release.mkdir(parents=True)
                (release / "docker-compose.production.yml").touch()
            (root / "current").symlink_to(root / "releases" / active)
            items = [(i, "sha256:" + str(i) * 64, r) for i, (r, _) in enumerate(history[3:])]
            with patch.object(guard, "ROOT", root), patch.object(guard, "plan", return_value=items) as plan, \
                 patch.object(guard, "free_mib", return_value=4000) as space, \
                 patch.object(guard, "verify_site"), patch.object(guard, "docker") as docker:
                self.assertEqual(guard.main("check", history), "CAPACITY_BLOCKED_ELIGIBLE")
                docker.assert_not_called()
                guard.main("recover", history)
                self.assertEqual(docker.call_count, 5)
                self.assertEqual(docker.call_args_list[0].args, ("image", "rm", "--no-prune", items[0][1]))
                docker.reset_mock()
                space.return_value = 9000
                self.assertEqual(guard.main("recover", history), "CAPACITY_READY")
                docker.assert_not_called()
                space.return_value = 3000
                plan.side_effect = [items, []]
                with self.assertRaises(RuntimeError):
                    guard.main("recover", history)
                docker.assert_not_called()


if __name__ == "__main__":
    unittest.main()
