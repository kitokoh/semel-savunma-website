"""Only synthetic Bash/SSH/df fixtures. These tests never contact a daemon or host."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("semel-docker-preflight.sh")
FIXTURE = """Filesystem 1048576-blocks Used Available Capacity Mounted on
/dev/synthetic 9000000 100 5120 20% /var/lib/docker
"""
READY = "SEMEL_PREFLIGHT_READY"
LOW = "SEMEL_PREFLIGHT_BELOW_FLOOR"
ARCH = "SEMEL_PREFLIGHT_WRONG_ARCH"
NO = "SEMEL_PREFLIGHT_UNAVAILABLE"


class DockerPreflightTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)
        self.commands = self.directory / "commands"
        self.commands.mkdir()
        ssh_dir = self.directory / ".ssh"
        ssh_dir.mkdir()
        for name in ("known_hosts", "semel_vps"):
            (ssh_dir / name).write_text("test-fixture-not-a-credential\n", encoding="utf-8")
        self.called = self.directory / "called"
        self.called.touch()
        self.env = os.environ.copy() | {
            "PATH": os.fspath(self.commands) + os.pathsep + os.environ["PATH"],
            "HOME": temp.name,
            "VPS_HOST": "host-private.example.invalid",
            "VPS_USER": "fixture",
            "VPS_SSH_PORT": "2222",
            "ARCH_FIXTURE": "x86_64", "ROOT_FIXTURE": "/var/lib/docker",
            "DF_FIXTURE": FIXTURE, "CALL_RECORD": os.fspath(self.called),
        }
        self.fake("timeout", 'shift; exec "$@"')
        self.fake("uname", '''
            [[ "$*" == "-m" ]] || exit 19
            printf '%s\\n' "$ARCH_FIXTURE"
            [[ "${UNAME_FAIL:-0}" == 0 ]]
        ''')
        self.fake("docker", '''
            printf '%s\\n' docker-info >> "$CALL_RECORD"
            [[ "$1" == --host && "$2" == unix:///var/run/docker.sock && "$3" == info &&
            "$4" == --format && "$5" == '{{.DockerRootDir}}' ]] || exit 20
            echo "fixture sensitive Docker stderr" >&2
            [[ "${DOCKER_FAIL:-0}" == 0 ]] || exit 1
            printf '%s\\n' "$ROOT_FIXTURE"
        ''')
        self.fake("df", '''
            printf '%s\\n' df >> "$CALL_RECORD"
            [[ "$*" == '-Pm -- /var/lib/docker' ]] || exit 20
            echo "fixture sensitive private mount stderr" >&2
            [[ "${DF_FAIL:-0}" == 0 ]] || exit 1
            printf '%s' "$DF_FIXTURE"
        ''')
        self.fake("ssh", '''
            [[ " $* " == *" -F /dev/null "* ]]
            [[ " $* " == *" StrictHostKeyChecking=yes "* ]]
            [[ " $* " == *" GlobalKnownHostsFile=/dev/null "* ]]
            [[ " $* " == *" BatchMode=yes "* ]]
            [[ " $* " == *" UserKnownHostsFile=$HOME/.ssh/known_hosts "* ]]
            [[ " $* " == *" fixture@host-private.example.invalid bash -s -- probe " ]]
            printf '%s\\n' ssh >> "$CALL_RECORD"
            echo "fixture sensitive private SSH diagnostic" >&2
            [[ "${SSH_FAIL:-0}" == 0 ]] || exit 1
            if [[ -v SSH_BANNER ]]; then
              printf '%s\\n' "$SSH_BANNER"
            else
              exec bash -s -- probe
            fi
        ''')

    def fake(self, program, body):
        path = self.commands / program
        path.write_text("#!/bin/bash\nset -euo pipefail\n" + body + "\n", encoding="utf-8")
        path.chmod(0o700)

    def call(self, mode, expected, code, **extra):
        result = subprocess.run(
            ["bash", str(SCRIPT), mode], env=self.env | extra,
            text=True, capture_output=True, timeout=10, check=False,
        )
        self.assertEqual((result.returncode, result.stdout, result.stderr), (code, expected + "\n", ""))

    def test_exact_original_floor_ready_below_with_no_disk_measures_printed(self):
        self.call("check", READY, 0)
        self.call("check", LOW, 1, DF_FIXTURE=FIXTURE.replace("5120", "5119"))
        self.call("check", READY, 0, DF_FIXTURE=FIXTURE.replace("5120", "00005120"))
        self.assertIn("docker-info", self.called.read_text())

    def test_wrong_arch_never_reads_data_root_or_disk(self):
        self.call("check", ARCH, 1, ARCH_FIXTURE="aarch64")
        self.assertEqual(self.called.read_text(), "ssh\n")

    def test_unavailable_on_missing_tools_alternate_root_bad_sample_or_ssh_failure(self):
        for fixture in [
            {"UNAME_FAIL": "1"}, {"ARCH_FIXTURE": "x86_64\nnoise"}, {"DOCKER_FAIL": "1"}, {"ROOT_FIXTURE": "/private/other"},
            {"DF_FAIL": "1"}, {"DF_FIXTURE": "fixture raw metrics"},
            {"DF_FIXTURE": FIXTURE + FIXTURE},
            {"DF_FIXTURE": FIXTURE.replace("5120", "999999999999999999999999999")},
            {"SSH_FAIL": "1"}, {"SSH_BANNER": "fixture banner with private host and usage"},
            {"SSH_BANNER": READY + "\nextra detail should not appear"},
        ]:
            with self.subTest(fixture=fixture):
                self.call("check", NO, 1, **fixture)

    def test_invalid_host_user_or_port_fail_before_ssh(self):
        for fixture in [
            {"VPS_HOST": "-oProxyCommand"}, {"VPS_USER": "account with spaces"},
            {"VPS_SSH_PORT": "0"}, {"VPS_SSH_PORT": "65536"}, {"VPS_SSH_PORT": "a"}, {"HOME": ""},
        ]:
            with self.subTest(fixture=fixture):
                self.call("check", NO, 1, **fixture)
        self.assertEqual(self.called.read_text(), "")
        (self.directory / ".ssh" / "known_hosts").unlink()
        self.call("check", NO, 1)
        self.assertEqual(self.called.read_text(), "")

    def test_workflow_early_and_late_calls_are_bracketed_by_trusted_setup_build_and_load(self):
        workflow = SCRIPT.parents[1] / ".github" / "workflows" / "ci.yml"
        source = workflow.read_text(encoding="utf-8")
        deploy = source.split("\n  deploy-vps:\n", 1)[1]
        setup = deploy.index("- name: Configure SSH")
        early, late = [i for i in range(len(deploy))
                       if deploy.startswith("bash scripts/semel-docker-preflight.sh check", i)]
        runner_build = deploy.index("docker build --platform linux/amd64")
        load = deploy.index("docker save semel-app:latest")
        self.assertLess(setup, early)
        self.assertLess(early, runner_build)
        self.assertLess(runner_build, late)
        self.assertLess(late, load)


if __name__ == "__main__":
    unittest.main()
