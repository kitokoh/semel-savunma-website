import base64
import importlib.util
import hashlib
import io
import tarfile
import json
import subprocess
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location("guard", Path(__file__).with_name("semel-storage-guard.py"))
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)
spec = importlib.util.spec_from_file_location("evidence", Path(__file__).with_name("semel-build-evidence.py"))
evidence = importlib.util.module_from_spec(spec)
spec.loader.exec_module(evidence)
history = [(str(i) * 40, "v2026.12.20-" + str(i)) for i in range(1, 10)]
active = history[0][0]
rev, tag = history[-1]
ident = "sha256:" + "a" * 64


class StorageGuard(unittest.TestCase):
    def test_builder_only_known_nonprotected_sources_older_than_three_days(self):
        other = "a" * 40
        with patch.object(guard, "plan", return_value=[(0, ident, rev), (999999, ident, rev)]) as plan, patch.object(guard.time, "time", return_value=1000000):
            tags = {t:r for r,t in history}
            tags["v2026.12.01-1"] = other
            self.assertEqual(guard.builder_plan(active, history, tags, [other]), [(0, ident, rev)])
            plan.assert_called_once_with(active, dict(history[3:]), {})
            with self.assertRaises(RuntimeError):
                guard.builder_plan(active, history, {"unverified": rev}, [])

    def test_old_layout_requires_full_export_and_all_existing_safeguards(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            release = root / "releases" / rev
            release.mkdir(parents=True)
            names = ["docker-compose.production.yml", "package.json", "Dockerfile", "pnpm-lock.yaml"]
            for name in names:
                (release / name).write_bytes(b"x")
            digest = guard.tree_digest([(n, hashlib.sha256(b"x").hexdigest()) for n in names])
            now = guard.time.time() + 2 * 86400
            with patch.object(guard, "ROOT", root):
                def candidate(**kw):
                    return guard.safe_old_release(rev, set(), set(), now, **kw)
                self.assertIsNone(candidate())
                self.assertIsNone(candidate(archive_hash="0" * 64))
                self.assertEqual(candidate(archive_hash=digest), release)
                self.assertIsNone(guard.safe_old_release(rev, {str(release)}, set(), now, archive_hash=digest))
                (release / "Dockerfile").write_bytes(b"local")
                self.assertIsNone(candidate(archive_hash=digest))
                (release / "Dockerfile").write_bytes(b"x")
                (release / ".env").write_bytes(b"local")
                self.assertIsNone(candidate(archive_hash=digest))

    def test_exact_source_archive_skips_modified_files_and_links(self):
        raw = io.BytesIO()
        with tarfile.open(fileobj=raw, mode="w") as tar:
            folder = tarfile.TarInfo("scripts/")
            folder.type = tarfile.DIRTYPE
            tar.addfile(folder)
            item = tarfile.TarInfo("scripts/rollout.sh")
            item.size = 4
            tar.addfile(item, io.BytesIO(b"code"))
        with patch.object(guard.subprocess, "Popen") as popen:
            proc = popen.return_value.__enter__.return_value
            proc.stdout = io.BytesIO(raw.getvalue())
            proc.wait.return_value = 0
            digest = guard.archive_digest(rev)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)
            (path / "scripts").mkdir()
            file = path / "scripts/rollout.sh"
            file.write_bytes(b"code")
            self.assertTrue(guard.matches_archive(path, digest))
            file.write_bytes(b"edit")
            self.assertFalse(guard.matches_archive(path, digest))
            file.write_bytes(b"code")
            extra = path / "local"
            extra.write_bytes(b"")
            self.assertFalse(guard.matches_archive(path, digest))
            extra.unlink()
            extra.symlink_to(file)
            self.assertFalse(guard.matches_archive(path, digest))

    def test_sources_exclude_fallbacks_masked_and_unknown_revisions(self):
        source = dict(history=history, excluded=[history[3][0]])
        with patch.object(guard, "command", return_value="\n".join(s for s, _ in history)), \
             patch.object(guard, "archive_digest", return_value="a"*64) as archive:
            result = guard.source_payload(source, [s for s, _ in history[:4]] + [rev, "f"*40])
            archive.assert_called_once_with(rev)
            self.assertEqual(result["sources"], {rev: "a"*64})
            with self.assertRaises(RuntimeError):
                guard.source_payload(source, ["--all"])

    def test_source_cleanup_revalidates_and_stops_at_threshold(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            release = root / "releases" / rev
            (release / "scripts").mkdir(parents=True)
            (release / "scripts/rollout.sh").write_bytes(b"x")
            (release / "docker-compose.production.yml").write_bytes(b"x")
            sha = hashlib.sha256(b"x").hexdigest()
            sources = {rev: guard.tree_digest([("scripts", "dir"), ("scripts/rollout.sh", sha),
                                               ("docker-compose.production.yml", sha)])}
            with patch.object(guard, "ROOT", root), patch.object(guard, "verify_site"), \
                 patch.object(guard, "free_mib", return_value=5000) as space, \
                 patch.object(guard, "source_references", return_value=set()) as refs, \
                 patch.object(guard, "mount_paths", return_value=set()), \
                 patch.object(guard.time, "time", return_value=release.stat().st_ctime + 172800):
                def run(mode="source-cleanup"):
                    return guard.main(mode, history, {}, sources, [])
                self.assertIn("exact=1 removed=0", run("source-preview"))
                self.assertTrue(release.is_dir())
                extra = release / "private.txt"
                extra.write_text("local edit")
                with patch.object(guard.time, "time", return_value=release.stat().st_ctime + 172800):
                    result = run()
                    self.assertIn("different=1", result)
                    self.assertNotIn(extra.name, result)
                    self.assertTrue(extra.exists())
                extra.unlink()
                with patch.object(guard.time, "time", return_value=release.stat().st_ctime + 172800):
                    for target in (root / "releases", release, release / "scripts"):
                        with patch.object(guard, "mount_paths", return_value={str(target)}):
                            self.assertIn("mounted=1", run())
                            self.assertTrue(release.is_dir())
                space.return_value = 8192
                self.assertIn("removed=0", run())
                space.return_value = 5000
                refs.return_value = {str(root / "releases")}
                self.assertIn("exact=0", run())
                refs.side_effect = [set(), {str(release / "scripts")}]
                with self.assertRaises(RuntimeError):
                    run()
                self.assertTrue(release.is_dir())
                refs.side_effect = None
                refs.return_value = set()
                self.assertIn("removed=1", run())
                self.assertFalse(release.exists())

    def test_image_profile_only_exposes_counts(self):
        self.image["Config"]["Env"].append("SECRET=never-print-this")
        with patch.object(guard, "docker", side_effect=[ident, json.dumps([self.image])]) as docker:
            result = " ".join(guard.image_profile())
            self.assertIn("untagged_builder=1", result)
            self.assertIn("untagged_stamped=1", result)
            self.assertNotIn("never-print-this", result)
            self.assertNotIn(ident, result)
            self.assertNotIn(rev, result)
            self.assertEqual([c.args[1] for c in docker.call_args_list], ["ls", "inspect"])
        with patch.object(guard, "docker", return_value="unexpected"):
            with self.assertRaises(RuntimeError):
                guard.image_profile()

    def test_source_usage_counts_active_and_other_without_names(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            target = root / "releases" / active
            target.mkdir(parents=True)
            (root / "current").symlink_to(target, target_is_directory=True)
            rows = f"120\t{target}\n70\t{target.parent / 'unlisted'}\n191\t{target.parent}"
            with patch.object(guard, "ROOT", root), patch.object(guard, "command", return_value=rows):
                self.assertEqual(guard.release_usage(), ["src_active=120MiB", "src_recent=0MiB",
                                                        "src_old=0MiB", "src_other=70MiB"])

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

    def test_logs_require_full_id_matching_export_and_active_release(self):
        def line(message):
            return "Déployer sur le VDS Verinox\tUNKNOWN STEP\t2026-12-20T17:14:04.4292018Z " + message
        active_pointer = "/opt/semel/releases/" + rev
        log = "\n".join(map(line, [f"#21 exporting manifest list {ident} done",
                                   "#21 naming to docker.io/library/semel-app:latest done",
                                   "Loaded image: semel-app:latest",
                                   "ACTIVE_RELEASE_B64=" + base64.b64encode(active_pointer.encode()).decode()]))
        self.assertEqual(evidence.exports(log, rev), {ident: "app"})
        wrong_pointer = line("ACTIVE_RELEASE_B64=" + base64.b64encode(
            ("/opt/semel/releases/" + active).encode()).decode())
        for bad in (log.replace("#21 naming", "#20 naming"), log.replace("aaa", "***"),
                    log.replace("Loaded image", "Other"), log.replace(log.splitlines()[-1], wrong_pointer),
                    log + "\n" + log, log + "\n" + log.splitlines()[-1]):
            self.assertEqual(evidence.exports(bad, rev), {})

    def test_manual_history_requires_proof_and_keeps_two_distinct_fallbacks(self):
        def line(message):
            return "Déployer sur le VDS Verinox\tstep\t2026-12-21T14:13:00Z " + message
        receipt = line("SEMEL_ACTIVATED_B64=" + base64.b64encode(("SEMEL_ACTIVATED=" + active).encode()).decode())
        pointer = line("ACTIVE_RELEASE_B64=" + base64.b64encode(("/opt/semel/releases/" + active).encode()).decode())
        logs = {7: "build-and-test\tstep\t2026-12-21T14:15:00Z preview",
                6: receipt + "\n" + pointer}
        runs = [["release", sha, version, i, "2026-12-20T14:00:00Z", "success"]
                for i, (sha, version) in enumerate(reversed(history[1:6]), 1)]
        runs += [["workflow_dispatch", active, history[0][1], 6, "2026-12-21T14:14:00Z", "success"],
                 ["workflow_dispatch", rev, tag, 7, "2026-12-21T14:15:00Z", "success"],
                 ["workflow_dispatch", rev, "main", 8, "2026-12-21T14:16:00Z", "success"],
                 ["workflow_dispatch", rev, tag, 9, "2026-12-21T14:17:00Z", "failure"],
                 ["push", rev, tag, 10, "2026-12-21T14:18:00Z", "success"],
                 ["release", active, history[0][1], 11, "2026-12-19T14:00:00Z", "success"]]
        for event, sha, _, run, _, _ in runs:
            if event == "release":
                legacy_receipt = base64.b64encode(("SEMEL_ACTIVATED=" + sha).encode()).decode()
                legacy_pointer = base64.b64encode(("/opt/semel/releases/" + sha).encode()).decode()
                logs[run] = line("SEMEL_ACTIVATED_B64=" + legacy_receipt) + "\n" + line("ACTIVE_RELEASE_B64=" + legacy_pointer)
        def fetch(run):
            self.assertLessEqual(run, 7)
            return logs.get(run, "legacy")
        result = evidence.collect(runs, fetch)
        self.assertEqual(result["history"], [list(row) for row in history[:6]])
        self.assertEqual(guard.protected_history(result["history"], active), dict(history[3:6]))
        for bad in ("", pointer, receipt, pointer + "\n" + receipt,
                    receipt + "\n" + line("ACTIVE_RELEASE_B64=" + base64.b64encode(("/opt/semel/releases/" + rev).encode()).decode()),
                    receipt + "\n" + receipt + "\n" + pointer):
            logs[6] = bad
            with self.assertRaises(ValueError):
                evidence.collect(runs, fetch)

    def test_legacy_manual_delivery_receipts_remain_verifiable(self):
        legacy = ["SEMEL_ACTIVATED=" + active, "Active release: /opt/semel/releases/" + active]
        self.assertTrue(evidence.manual_delivery(legacy, active))
        self.assertFalse(evidence.manual_delivery([], active))
        self.assertIsNone(evidence.decode_b64_line("ACTIVE_RELEASE_B64=***", "ACTIVE_RELEASE_B64="))

    def test_production_job_success_not_aggregate_result_and_masked_sha_protected(self):
        runs = [["workflow_dispatch", sha, version, i, f"2026-12-21T14:0{9-i}:00Z", "success"]
                for i, (sha, version) in enumerate(history[:6], 1)]
        runs[0][-1] = "failure"  # unrelated iOS job failed
        runs.append([*runs[1][:3], 7, "2026-12-21T14:00:00Z", "success"])
        data = {}
        for _, sha, _, run, finished, _ in runs:
            job = dict(name=evidence.DEPLOY, id=run+100, head_sha=sha, run_id=run,
                       status="completed", conclusion="skipped" if run == 6 else "success",
                       completed_at=finished)
            data[f"runs/{run}/jobs?filter=latest&per_page=100"] = json.dumps(dict(total_count=1, jobs=[job]))
            if run != 6:
                marker = "***" if run == 2 else sha
                data[f"jobs/{run+100}/logs"] = (
                    f"{finished} SEMEL_ACTIVATED={marker}\n{finished} Active release: /opt/semel/releases/{marker}")
        result = evidence.production_jobs(runs, data.__getitem__)
        self.assertEqual(result["history"], [list(history[i]) for i in (0, 2, 3, 4)])
        self.assertEqual(guard.protected_history(result["history"], active), dict(history[4:5]))
        key = "runs/1/jobs?filter=latest&per_page=100"
        for changed in ({"head_sha": rev}, {"run_id": 15}, {"status": "in_progress"}):
            payload = json.loads(data[key])
            payload["jobs"][0].update(changed)
            with self.assertRaises(ValueError):
                evidence.production_jobs(runs, {**data, key: json.dumps(payload)}.__getitem__)
        for replacement in ("", "2026-12-21T14:00:00Z SEMEL_ACTIVATED=" + active):
            with self.assertRaises(ValueError):
                evidence.production_jobs(runs, {**data, "jobs/101/logs": replacement}.__getitem__)
        with self.assertRaises(ValueError):
            evidence.production_jobs(runs[:4], data.__getitem__)

    def test_old_proven_targets_survive_build_only_runs(self):
        runs = []
        def get(path):
            kind, value, _ = path.split("/")
            index = int(value) - 1
            if index < 26:
                self.assertEqual(kind, "runs")
                return json.dumps(dict(total_count=0, jobs=[]))
            _, sha, _, run, finished, _ = runs[index]
            if kind == "jobs":
                return (f"{finished} SEMEL_ACTIVATED={sha}\n{finished} Active release: /opt/semel/releases/{sha}")
            job = dict(name=evidence.DEPLOY, id=run, head_sha=sha, run_id=run,
                       status="completed", conclusion="success", completed_at=finished)
            return json.dumps(dict(total_count=1, jobs=[job]))

        for i in range(46):
            date = f"2026-12-29T15:{59-i:02d}:00Z"
            runs.append(["workflow_dispatch", f"{i+1:040x}", f"v2026.12.29-{46-i}", i+1, date, "success"])
        result = evidence.production_jobs(runs, get)
        self.assertEqual(result["history"], [r[1:3] for r in runs[26:]])
        self.assertEqual(guard.protected_history(result["history"], runs[26][1]), dict(r[1:3] for r in runs[29:]))

    def test_release_event_without_activation_is_not_production_history(self):
        run = ["release", active, history[0][1], 1, "2026-12-21T14:00:00Z", "success"]
        with self.assertRaisesRegex(ValueError, "Insufficient verified delivery history"):
            evidence.collect([run], lambda _: "CI succeeded; production deployment was skipped.")

    def test_missing_manual_log_stops_history_construction(self):
        def unavailable(run):
            raise evidence.subprocess.TimeoutExpired("read", 12)
        runs = [["workflow_dispatch", active, history[0][1], 1, "2026-12-21T14:00:00Z", "success"]]
        with self.assertRaisesRegex(ValueError, "log unavailable"):
            evidence.collect(runs, unavailable)

    def test_runtime_requires_successful_export_and_release_history(self):
        self.image["Config"].update(User="node", Cmd=["node", "dist/index.js"], Env=["NODE_ENV=production"])
        app = {ident: [rev, "app"]}
        approved = guard.protected_history(history, active)
        self.assertEqual(guard.candidate(self.image, set(), approved, 1800000000, app)[2], rev)
        for receipts in ({}, {ident: [rev, "migrate"]}, {ident: [active, "app"]}):
            self.assertIsNone(guard.candidate(self.image, set(), approved, 1800000000, receipts))
        self.assertIsNone(guard.candidate(self.image, {ident}, approved, 1800000000, app))
        self.assertIsNone(guard.candidate(self.image, set(), approved, 1735689601, app))

    def test_retained_history(self):
        self.assertEqual(guard.protected_history(history, active), dict(history[3:]))
        for invalid in (history[:3], history[::-1], history + [history[1]]):
            with self.assertRaises(RuntimeError):
                guard.protected_history(invalid, active)

    def test_scheduler_does_not_require_cleanup_history_for_read_only_modes(self):
        workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/vds-storage.yml").read_text()
        self.assertIn(
            "- name: Prepare successful releases from this repository\n"
            "        if: github.event_name == 'workflow_dispatch' && contains(fromJSON('[\"recover\",\"source-preview\",\"source-cleanup\",\"builder-preview\",\"builder-cleanup\"]'), inputs.mode)\n",
            workflow,
        )
        # Execute the workflow's actual payload construction. In read-only
        # mode the runner does not need a history file or release logs.
        shell = workflow.split('          elif [[ "$MODE" == recover ]]; then\n', 1)[1]
        shell = 'if [[ "$MODE" == recover ]]; then\n' + shell.split('          fi\n', 1)[0] + 'fi\n'
        shell = 'set -eu\n' + shell + 'printf "%s" "$history"'
        with tempfile.TemporaryDirectory() as temp:
            env = {**os.environ, "RUNNER_TEMP": temp}
            for mode in ("check", "audit"):
                check = subprocess.check_output(["bash", "-c", shell], env={**env, "MODE": mode})
                self.assertEqual(json.loads(base64.b64decode(check)), {"history": [], "exports": {}})
            missing = subprocess.run(["bash", "-c", shell], env={**env, "MODE": "recover"}, capture_output=True)
            self.assertNotEqual(missing.returncode, 0)
            approved = {"history": history, "exports": {}}
            (Path(temp) / "semel-history").write_text(json.dumps(approved))
            encoded = subprocess.check_output(["bash", "-c", shell], env={**env, "MODE": "recover"})
            self.assertEqual(json.loads(base64.b64decode(encoded)), json.loads(json.dumps(approved)))

    def test_storage_audit_is_read_only_and_reports_only_approved_totals(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            du = f"9000\t{root}\n2200\t{root}/releases\n1100\t{root}/downloads\n"
            docker_rows = "Images|8.4GB|1.2GB (14%)\nContainers|220MB|0B (0%)\nLocal Volumes|3.1GB|0B (0%)\nBuild Cache|0B|0B (0%)"
            with patch.object(guard, "ROOT", root), patch.object(guard, "free_mib", return_value=6137), \
                 patch.object(guard, "command", return_value=du) as command, \
                 patch.object(guard, "docker", return_value=docker_rows) as docker:
                result = guard.main("audit", [])
                self.assertIn("free=6137MiB", result)
                self.assertIn("releases=2200MiB", result)
                self.assertIn("downloads=1100MiB", result)
                self.assertIn("docker_images=8.4GB,reclaimable=1.2GB (14%)", result)
                command.assert_called_once()
                docker.assert_called_once_with("system", "df", "--format", "{{.Type}}|{{.Size}}|{{.Reclaimable}}")

    def test_storage_audit_rejects_paths_outside_semel_root(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            with patch.object(guard, "ROOT", root), patch.object(guard, "free_mib", return_value=6000), \
                 patch.object(guard, "command", return_value="10\t/etc"):
                with self.assertRaisesRegex(RuntimeError, "capacity-stage-read_only_audit"):
                    guard.main("audit", [])

    def test_old_release_removal_requires_verified_old_unreferenced_source(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            releases = root / "releases"
            release = releases / rev
            (release / "scripts").mkdir(parents=True)
            (release / "docker-compose.production.yml").write_text("name: semel\n")
            (release / "scripts" / "rollout.sh").write_text("#!/bin/sh\n")
            old = 1_700_000_000
            os.utime(release, (old, old))
            now = old + 3 * 24 * 3600
            with patch.object(guard, "ROOT", root):
                self.assertEqual(guard.safe_old_release(rev, set(), set(), now), release)
                self.assertIsNone(guard.safe_old_release(rev, {str(release)}, set(), now))
                self.assertIsNone(guard.safe_old_release(rev, set(), {str(release)}, now))
                self.assertIsNone(guard.safe_old_release(rev, set(), set(), old + 60))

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
                 patch.object(guard, "verify_site"), \
                 patch.object(guard, "docker") as docker:
                self.assertEqual(guard.main("check", []), "CAPACITY_BLOCKED_4000MIB")
                docker.assert_not_called()
                space.return_value = 6000
                self.assertEqual(guard.main("check", []), "CAPACITY_LOW_6000MIB")
                docker.assert_not_called()
                plan.assert_not_called()
                space.return_value = 4000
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

    def test_image_eligibility_does_not_require_the_old_source_directory(self):
        # #94: an old release whose source directory is already gone still leaves
        # its image behind. That image must stay reclaimable, otherwise the guard
        # reports CAPACITY_BLOCKED forever with nothing eligible.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            current = root / "releases" / active
            current.mkdir(parents=True)
            (current / "docker-compose.production.yml").touch()
            (root / "current").symlink_to(current)
            approved = guard.protected_history(history, active)
            self.assertFalse((root / "releases" / rev).exists())
            self.image["Config"].update(User="node", Cmd=["node", "dist/index.js"], Env=["NODE_ENV=production"])
            receipts = {ident: [rev, "app"]}
            with patch.object(guard, "ROOT", root), patch.object(guard, "verify_site", return_value=set()), \
                 patch.object(guard, "docker") as docker:
                docker.side_effect = lambda *args: {
                    ("ps", "-aq", "--no-trunc"): "b" * 64,
                    ("container", "inspect", "-f", "{{.Image}}", "b" * 64): "sha256:" + "c" * 64,
                    ("image", "ls", "-q", "--no-trunc", "--filter", "dangling=true"): ident,
                    ("image", "inspect", ident): __import__("json").dumps([self.image]),
                }[args]
                rows = guard.plan(active, approved, receipts)
                self.assertEqual([row[1] for row in rows], [ident])

    def test_blocked_result_explains_itself_without_paths_or_ids(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            current = root / "releases" / active
            current.mkdir(parents=True)
            (root / "current").symlink_to(current)
            counts = {"dangling": 3, "eligible": 0, "in_use": 1, "tagged": 0,
                      "unapproved_revision": 2, "unexpected_config": 0, "too_recent": 0}
            with patch.object(guard, "ROOT", root), patch.object(guard, "verify_site"), \
                 patch.object(guard, "plan", return_value=[]), \
                 patch.object(guard, "image_inventory", return_value=counts), \
                 patch.object(guard, "free_mib", return_value=3000):
                result = guard.main("recover", history)
                self.assertTrue(result.startswith("CAPACITY_BLOCKED_3000MIB "))
                self.assertIn("dangling=3", result)
                self.assertIn("unapproved_revision=2", result)
                self.assertNotIn(ident, result)
                self.assertNotIn(str(root), result)

    def test_recovery_history_does_not_require_old_source_directories(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            current = root / "releases" / active
            current.mkdir(parents=True)
            (root / "current").symlink_to(current)
            with patch.object(guard, "ROOT", root), patch.object(guard, "verify_site"), \
                 patch.object(guard, "plan", return_value=[]) as plan, \
                 patch.object(guard, "source_references", side_effect=AssertionError), \
                 patch.object(guard, "free_mib", return_value=9000):
                self.assertEqual(guard.main("recover", history), "CAPACITY_READY")
                self.assertEqual(plan.call_args.args[1], dict(history[3:]))


if __name__ == "__main__":
    unittest.main()
