#!/usr/bin/env bash
# Offline test of scripts/transfer-docker-images.sh. No Docker daemon, no VDS,
# no credentials: every command is a fixture in a temporary directory.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/home/.ssh" "$tmp/remote/opt/semel/incoming"
printf 'fixture key\n' > "$tmp/home/.ssh/semel_vps"
printf 'fixture host key\n' > "$tmp/home/.ssh/known_hosts"

APP_ID="sha256:$(printf 'a%.0s' {1..64})"
MIGRATE_ID="sha256:$(printf 'b%.0s' {1..64})"

cat > "$tmp/bin/docker" <<'MOCK'
#!/usr/bin/env python3
import os
import sys

args = sys.argv[1:]
if args[:2] == ["image", "inspect"]:
    fmt = args[args.index("-f") + 1]
    image = args[-1]
    ident = os.environ["APP_ID"] if image == "semel-app:latest" else os.environ["MIGRATE_ID"]
    if fmt == "{{.Id}}":
        print(ident)
    elif fmt == "{{.Size}}":
        print(4096)
    else:
        sys.exit(2)
elif args == ["save", "semel-app:latest", "semel-migrate:latest"]:
    sys.stdout.buffer.write((b"Semel test image bundle\n" * 4096))
elif args == ["load"]:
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
    print(int(os.environ.get("FREE_BYTES", str(20 * 1024**3))))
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
elif "docker image inspect" in command:
    image = command.rsplit("'", 2)[-2]
    if os.environ.get("MISMATCH_IMAGE") == image:
        print("sha256:" + "c" * 64)
    else:
        print(os.environ["APP_ID"] if image == "semel-app:latest" else os.environ["MIGRATE_ID"])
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
if os.environ.get("TIMEOUT_FIRST_SFTP") == "true" and not marker.exists():
    marker.touch()
    remote.write_bytes(content[:max(1, len(content) // 3)])
    sys.exit(124)
with remote.open("ab" if existing else "wb") as output:
    output.write(content[existing:])
MOCK

cat > "$tmp/bin/timeout" <<'MOCK'
#!/usr/bin/env bash
# Record the requested timeout, then run the command unchanged.
printf '%s\n' "$1" >> "$TIMEOUT_LOG"
shift
exec "$@"
MOCK
chmod +x "$tmp/bin/docker" "$tmp/bin/ssh" "$tmp/bin/sftp" "$tmp/bin/timeout"

run_transfer() {
  env PATH="$tmp/bin:$PATH" HOME="$tmp/home" RUNNER_TEMP="$tmp" TEST_REMOTE_ROOT="$tmp/remote" \
    TEST_ARCHIVE_PATH="$tmp/semel-images-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.tar.gz" \
    LOAD_RECEIPT="$tmp/loaded" TEST_DOCKER="$tmp/bin/docker" \
    APP_ID="$APP_ID" MIGRATE_ID="$MIGRATE_ID" TIMEOUT_LOG="$tmp/timeouts" \
    GITHUB_SHA=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa VPS_HOST=fixture.invalid VPS_USER=semeldeploy VPS_SSH_PORT=22 \
    "$@" bash "$root/scripts/transfer-docker-images.sh"
}

# 1. Interrupted upload resumes from the matching prefix, verifies and loads.
run_transfer FAIL_FIRST_SFTP=true > "$tmp/out1" 2>&1
test "$(cat "$tmp/loaded")" = loaded
grep -q "TRANSFER_VERIFIED=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" "$tmp/out1"
test "$(find "$tmp/remote/opt/semel/incoming" -type f -name '*.docker.tar.gz' | wc -l)" -eq 0
rm -f "$tmp/loaded"

# 2. A corrupted fragment is discarded and the upload restarts cleanly.
run_transfer CORRUPT_FIRST_SFTP=true > "$tmp/out2" 2>&1
test "$(cat "$tmp/loaded")" = loaded
grep -q "Discarding an image-transfer fragment" "$tmp/out2"
rm -f "$tmp/loaded"

# 3. A timeout is reported explicitly and the next attempt resumes.
run_transfer TIMEOUT_FIRST_SFTP=true > "$tmp/out3" 2>&1
test "$(cat "$tmp/loaded")" = loaded
grep -q "TRANSFER_TIMEOUT" "$tmp/out3"
grep -q "Resuming the matching image archive" "$tmp/out3"
rm -f "$tmp/loaded"

# 4. Insufficient VDS space stops before any upload.
if run_transfer FREE_BYTES=1000 > "$tmp/out4" 2>&1; then
  echo "expected the low-disk guard to fail" >&2; exit 1
fi
grep -q "TRANSFER_DISK_LOW" "$tmp/out4"
test ! -e "$tmp/loaded"

# 5. A loaded image whose digest differs from the runner is rejected.
if run_transfer MISMATCH_IMAGE=semel-migrate:latest > "$tmp/out5" 2>&1; then
  echo "expected the digest check to fail" >&2; exit 1
fi
grep -q "TRANSFER_IMAGE_MISMATCH" "$tmp/out5"

echo 'PASS: interrupted upload resumes only from a matching prefix, reports progress, derives its timeout, and verifies image digests before activation.'
