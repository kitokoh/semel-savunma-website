#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/home/.ssh" "$tmp/remote/opt/semel/incoming"
printf 'fixture key\n' > "$tmp/home/.ssh/semel_vps"
printf 'fixture host key\n' > "$tmp/home/.ssh/known_hosts"

cat > "$tmp/bin/docker" <<'MOCK'
#!/usr/bin/env python3
import os
import sys
import subprocess

if sys.argv[1:] == ["save", "semel-app:latest", "semel-migrate:latest"]:
    sys.stdout.buffer.write((b"Semel test image bundle\n" * 4096))
elif sys.argv[1:] == ["load"]:
    data = sys.stdin.buffer.read()
    if not data.startswith(b"Semel test image bundle"):
        sys.exit(2)
    with open(os.environ["LOAD_RECEIPT"], "w") as out:
        out.write("loaded")
else:
    sys.exit(2)
MOCK

cat > "$tmp/bin/ssh" <<'MOCK'
#!/usr/bin/env python3
import hashlib
import os
import re
import subprocess
import sys
from pathlib import Path

command = sys.argv[-1]
root = Path(os.environ["TEST_REMOTE_ROOT"])
match = re.search(r"/opt/semel/incoming/[0-9a-f]{40}\.docker\.tar\.gz", command)
path = root / "opt/semel/incoming" / (match.group(0).rsplit("/", 1)[-1] if match else "")
if command.startswith("install -d"):
    path.parent.mkdir(parents=True, exist_ok=True)
elif "shutil.disk_usage" in command:
    print(20 * 1024**3)
elif "stat -c %s" in command:
    print(path.stat().st_size if path.exists() and not path.is_symlink() else 0)
elif re.search(r"sha256sum '[^']+\.docker\.tar\.gz'", command) and "head -c" not in command:
    print(hashlib.sha256(path.read_bytes()).hexdigest())
elif "head -c" in command and "sha256sum" in command:
    size = int(re.search(r"head -c '?(\d+)'?", command).group(1))
    print(hashlib.sha256(path.read_bytes()[:size]).hexdigest())
elif "rm -f --" in command and ": >" in command:
    path.unlink(missing_ok=True)
    path.touch(mode=0o600)
elif "docker load" in command:
    if subprocess.run(["gzip", "-t", str(path)], check=False).returncode:
        sys.exit(1)
    with subprocess.Popen(["gzip", "-dc", str(path)], stdout=subprocess.PIPE) as stream:
        result = subprocess.run([sys.executable, os.environ["TEST_DOCKER"], "load"], stdin=stream.stdout, env=os.environ.copy())
        stream.stdout.close()
        if result.returncode or stream.wait():
            sys.exit(1)
    path.unlink()
    (path.parent / ".failed-once").unlink(missing_ok=True)
else:
    print("unexpected SSH request", command, file=sys.stderr)
    sys.exit(2)
MOCK

cat > "$tmp/bin/sftp" <<'MOCK'
#!/usr/bin/env python3
import os
import shlex
import sys
from pathlib import Path

batch = Path(sys.argv[sys.argv.index("-b") + 1]).read_text().strip()
verb, append_flag, local_name, remote_name = shlex.split(batch)
assert verb == "put" and append_flag == "-a"
local = Path(os.environ["TEST_ARCHIVE_PATH"])
remote = Path(os.environ["TEST_REMOTE_ROOT"]) / "opt/semel/incoming" / remote_name.rsplit("/", 1)[-1]
remote.parent.mkdir(parents=True, exist_ok=True)
existing = remote.stat().st_size if remote.exists() else 0
content = local.read_bytes()
marker = remote.parent / ".failed-once"
if os.environ.get("FAIL_FIRST_SFTP") == "true" and not marker.exists():
    marker.touch()
    remote.write_bytes(content[:max(1, len(content) // 2)])
    sys.exit(1)
if os.environ.get("CORRUPT_FIRST_SFTP") == "true" and not marker.exists():
    marker.touch()
    fragment = bytearray(content[:max(1, len(content) // 2)])
    fragment[0] ^= 0xff
    remote.write_bytes(fragment)
    sys.exit(1)
with remote.open("ab" if existing else "wb") as output:
    output.write(content[existing:])
MOCK

cat > "$tmp/bin/timeout" <<'MOCK'
#!/usr/bin/env bash
shift
exec "$@"
MOCK
chmod +x "$tmp/bin/docker" "$tmp/bin/ssh" "$tmp/bin/sftp" "$tmp/bin/timeout"

env PATH="$tmp/bin:$PATH" HOME="$tmp/home" RUNNER_TEMP="$tmp" TEST_REMOTE_ROOT="$tmp/remote" \
  TEST_ARCHIVE_PATH="$tmp/semel-images-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.tar.gz" \
  LOAD_RECEIPT="$tmp/loaded" TEST_DOCKER="$tmp/bin/docker" FAIL_FIRST_SFTP=true \
  GITHUB_SHA=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa VPS_HOST=fixture.invalid VPS_USER=semeldeploy VPS_SSH_PORT=22 \
  bash "$root/scripts/transfer-docker-images.sh"
test "$(cat "$tmp/loaded")" = loaded
test "$(find "$tmp/remote/opt/semel/incoming" -type f -name '*.docker.tar.gz' | wc -l)" -eq 0
rm -f "$tmp/loaded"
env PATH="$tmp/bin:$PATH" HOME="$tmp/home" RUNNER_TEMP="$tmp" TEST_REMOTE_ROOT="$tmp/remote" \
  TEST_ARCHIVE_PATH="$tmp/semel-images-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.tar.gz" \
  LOAD_RECEIPT="$tmp/loaded" TEST_DOCKER="$tmp/bin/docker" CORRUPT_FIRST_SFTP=true \
  GITHUB_SHA=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa VPS_HOST=fixture.invalid VPS_USER=semeldeploy VPS_SSH_PORT=22 \
  bash "$root/scripts/transfer-docker-images.sh"
test "$(cat "$tmp/loaded")" = loaded
test "$(find "$tmp/remote/opt/semel/incoming" -type f -name '*.docker.tar.gz' | wc -l)" -eq 0
echo 'PASS: interrupted upload resumes only from a matching prefix, then verifies and loads the bundle.'
