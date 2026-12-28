"""Exercise only the password-reset function with synthetic files and stubs.

Never run the root installer, Dovecot, Postfix, real chown or an external
command that could access a mailbox. No password is entered or generated.
"""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

if os.name == "posix":
    import pty


@unittest.skipUnless(os.name == "posix" and shutil.which("bash") and shutil.which("flock"),
                     "requires Bash, flock and a local PTY")
class PasswordGuardTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.config = self.root / "fixture"
        self.config.mkdir(mode=0o710)
        (self.config / "ready").touch()
        self.users = self.config / "users"
        self.original = b"info@example.test:fake-old\ncontact@example.test:untouched\n"
        self.users.write_bytes(self.original)
        self.users.chmod(0o640)
        script = Path(__file__).with_name("semel-inbound.sh").read_text(encoding="utf-8")
        self.function = script[script.index("password_reset() ("):script.index('\ncase "${1:-}" in')]
        self.prelude = r'''
set -euo pipefail
umask 077
config="$1"; domain=example.test; mode="$2"; shift 2
fail() { echo "$*" >&2; exit 1; }
getent() { [[ "$*" == "group dovecot" ]]; printf "dovecot:x:0:\n"; }
# Simulate uid/gid root ownership, but enforce actual permissions and link counts.
stat() {
  local path="${@: -1}"
  [[ "$path" == "$config" || "$path" == "$config/"* ]] || exit 99
  local mode actual actual_uid
  mode=$(command stat -c '%a' "$path")
  actual=$(command stat -c '%h' "$path")
  actual_uid=$(command stat -c '%u' "$path")
  [[ $actual_uid == "$(id -u)" ]] || exit 99
  case "$2" in
    "%u:%g:%a") echo "0:0:$mode";;
    "%u") echo 0;;
    "%u:%g:%a:%h") echo "0:0:$mode:$actual";;
    "%u:%a:%h") echo "0:$mode:$actual";;
    *) exit 99;;
  esac
}
doveconf() {
  [[ "$*" == "-h auth_cache_size" ]]
  if [[ "$mode" == cache ]]; then echo 1M; else echo 0; fi
}
doveadm() {
  [[ "$*" == "pw -s SHA512-CRYPT" ]]
  echo prompted >> "$config/calls"
  if [[ "$mode" == cancel ]]; then return 1; fi
  if [[ "$mode" == badhash ]]; then printf '{SHA512-CRYPT}bad\n'; return; fi
  printf '{SHA512-CRYPT}$6$fixturesalt$'; printf 'a%.0s' {1..86}; printf '\n'
}
chown() {
  [[ "$1" == "root:0" && "$2" == "$config/users."* ]]
  [[ "$mode" != chownfail ]]
}
'''
    def run_fixture(self, *args, mode="normal", terminal=True):
        code = self.prelude + "\n" + self.function + '\npassword_reset "$@"\n'
        command = ["bash", "-c", code, "fixture", str(self.config), mode, *args]
        if not terminal:
            return subprocess.run(command, stdin=subprocess.DEVNULL,
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=20)
        master, slave = pty.openpty()
        try:
            with subprocess.Popen(command, stdin=slave, stdout=subprocess.PIPE,
                                  stderr=subprocess.STDOUT) as process:
                output, _ = process.communicate(timeout=20)
                return subprocess.CompletedProcess(command, process.returncode, output)
        finally:
            os.close(master)
            os.close(slave)

    def unchanged(self, result, prompted=False):
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.users.read_bytes(), self.original)
        self.assertEqual((self.config / "calls").exists(), prompted)
        self.assertFalse(list(self.config.glob("users.*")))
        self.assertNotIn(b"fixturesalt", result.stdout)

    def test_only_selected_fixture_is_changed_and_no_secret_output(self):
        result = self.run_fixture("info")
        self.assertEqual(result.returncode, 0, result.stdout)
        self.assertIn(b"MAILBOX_PASSWORD_REPLACED", result.stdout)
        self.assertNotIn(b"fixturesalt", result.stdout)
        self.assertEqual(self.users.read_text(), "contact@example.test:untouched\n"
                         "info@example.test:{SHA512-CRYPT}$6$fixturesalt$" + "a" * 86 + "\n")
        self.assertEqual(self.users.stat().st_mode & 0o777, 0o640)
        self.assertEqual(list(self.config.glob("users.*")), [])

    def test_requires_interactive_console(self):
        self.unchanged(self.run_fixture("info", terminal=False))

    def test_rejects_alias_or_other_account(self):
        self.unchanged(self.run_fixture("unknown"))

    def test_rejects_extra_argument(self):
        self.unchanged(self.run_fixture("info", "extra"))

    def test_rejects_writable_directory(self):
        self.config.chmod(0o770)
        self.unchanged(self.run_fixture("info"))

    def test_rejects_exposed_credentials(self):
        self.users.chmod(0o644)
        self.unchanged(self.run_fixture("info"))

    def test_rejects_symlink_store(self):
        other = self.root / "other"
        self.users.rename(other)
        self.users.symlink_to(other)
        self.unchanged(self.run_fixture("info"))

    def test_rejects_hardlinked_store(self):
        os.link(self.users, self.root / "other")
        self.unchanged(self.run_fixture("info"))

    def test_rejects_symlink_lock(self):
        target = self.root / "target"
        target.write_text("keep")
        (self.config / "password.lock").symlink_to(target)
        self.unchanged(self.run_fixture("info"))
        self.assertEqual(target.read_text(), "keep")

    def test_rejects_active_auth_cache(self):
        self.unchanged(self.run_fixture("info", mode="cache"))

    def test_rejects_duplicate_target_without_prompt(self):
        self.original += b"info@example.test:second-old\n"
        self.users.write_bytes(self.original)
        self.unchanged(self.run_fixture("info"))

    def test_prompt_cancel_keeps_old_file(self):
        self.unchanged(self.run_fixture("info", mode="cancel"), prompted=True)

    def test_malformed_hash_keeps_old_file(self):
        self.unchanged(self.run_fixture("info", mode="badhash"), prompted=True)

    def test_failure_cleans_temp_file(self):
        self.unchanged(self.run_fixture("info", mode="chownfail"), prompted=True)
