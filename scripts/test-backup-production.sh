#!/usr/bin/env bash
# Offline test of the actual backup orchestration. Never run on the VDS.
set -Eeuo pipefail
umask 077
test_root="$(mktemp -d /tmp/semel-backup-test.XXXXXXXX)"
trap 'rm -rf -- "$test_root"' EXIT
repo="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
root="$test_root/semel"
mkdir -p "$root/backup" "$root/releases/0000000000000000000000000000000000000000/scripts" "$test_root/bin" "$test_root/home"
ln -s "$root/releases/0000000000000000000000000000000000000000" "$root/current"
# Only the application root is changed. No production .env, binaries, data, or credentials are used.
sed "s|/opt/semel|$root|g" "$repo/scripts/backup-production.sh" > "$test_root/runner.sh"
# Same isolated root for snapshot path validation.
sed "s|/opt/semel|$root|g" "$repo/scripts/check-backup-freshness.py" > "$root/current/scripts/check-backup-freshness.py"
cat > "$root/current/scripts/check-b2-private.py" <<'PY'
import os, sys
sys.exit(0 if sys.argv[1:] == ["test-backup"] and os.environ["TEST_METADATA"] != "public" else 1)
PY
cat > "$root/backup/config.sh" <<'CONFIG'
B2_CAPS_CONFIRMED=1
B2_BACKUP_BUCKET=test-backup
CONFIG
touch "$root/backup/rclone.conf"
printf '%s\n' 'synthetic password, never used' > "$root/backup/restic-password"
cp "$root/backup/config.sh" "$test_root/default-config"
cat > "$test_root/bin/docker" <<'MOCK'
#!/bin/bash
set -eu
case "$*" in
  *'INSERT INTO production_backup_activity'*)
    printf '%s\n' 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';;
  *'UPDATE production_backup_activity'* | *'UPDATE production_backup_control'*)
    printf 'sql %s\n' "$*" >> "$TEST_LOG";;
  *'SELECT enabled FROM production_backup_control'*)
    if [[ "$TEST_ENABLED" == 'pause-before-transfer' ]]; then
      if grep -q '^enabled read$' "$TEST_LOG"; then
        printf 'f\n'
      else
        printf 'enabled read\n' >> "$TEST_LOG"
        printf 't\n'
      fi
    elif [[ "$TEST_ENABLED" == pause-after-transfer ]]; then
      count="$(grep -c '^enabled read$' "$TEST_LOG" || true)"
      printf 'enabled read\n' >> "$TEST_LOG"
      if [[ "$count" -ge 2 ]]; then printf 'f\n'; else printf 't\n'; fi
    else
      printf '%s\n' "$TEST_ENABLED"
    fi;;
  *'exec psql -X'*)
    IFS= read -r begin
    IFS= read -r export
    IFS= read -r external
    [[ "$begin" == 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;' ]]
    [[ "$export" == 'SELECT pg_export_snapshot();' ]]
    [[ "$external" == 'SELECT EXISTS (SELECT 1 FROM public.files);' ]]
    printf '00000001-00000002-1\n%s\n' "$TEST_EXTERNAL"
    IFS= read -r rollback
    IFS= read -r quit
    [[ "$rollback" == 'ROLLBACK;' && "$quit" == '\q' ]];;
  *'pg_dump'*)
    [[ "$*" == *'--snapshot=00000001-00000002-1'* ]]
    case "$*" in
      *'--exclude-table-data=public.media_blobs'*) printf 'app-dump\n';;
      *'--data-only --table=public.media_blobs'*) printf 'blob-dump\n';;
      *) exit 42;;
    esac
    printf 'dump %s\n' "$*" >> "$TEST_LOG";;
  *'pg_restore --list'*)
    IFS= read -r dump
    case "$dump" in
      app-dump) printf '1; 1 1 TABLE DATA public files fake\n';;
      blob-dump) printf '2; 2 2 TABLE DATA public media_blobs fake\n';;
      *) exit 43;;
    esac;;
  *) printf 'Unexpected Docker command\n' >&2; exit 44;;
esac
MOCK
cat > "$test_root/bin/rclone" <<'MOCK'
#!/bin/bash
set -eu
[[ "$*" == 'size semel-b2:test-backup --b2-versions --json' ]]
printf '{"bytes":%s}\n' "$TEST_B2_USED"
MOCK
cat > "$test_root/bin/restic" <<'MOCK'
#!/bin/bash
set -eu
metadata=f
if [[ "$1" == --no-lock && "$2" == --no-cache ]]; then metadata=t; shift 2; fi
[[ "$1" == -r ]]
case "$2" in
  rclone:semel-b2:test-backup/database | rclone:semel-b2:test-backup/media) provider=b2;;
  rclone:semel-r2:test-mirror/database | rclone:semel-r2:test-mirror/media) provider=r2;;
  *) exit 45;;
esac
kind="${2##*/}"
file="$TEST_LOG.$provider.$kind"
printf 'restic %s %s %s\n' "$3" "$2" "${*:4}" >> "$TEST_LOG"
case "$3" in
  cat)
    [[ "$4" == config ]]
    if [[ "$metadata" == t ]]; then
      if [[ "$kind" == database ]]; then char=a; else char=b; fi
      printf '{"version":2,"id":"'
      printf '%064d' 0 | tr 0 "$char"
      printf '"}\n'
    fi;;
  backup)
    [[ "$metadata" == f && ( "$TEST_FAIL_UPLOAD" == f || "$kind" == database ) ]]
    [[ "$4" == --host && "$5" == semel-production && "$6" == --tag ]]
    printf '%s\n%s\n' "$7" "$PWD/$kind" > "$file";;
  snapshots)
    [[ "$metadata" == t && "$4" == --json ]]
    if [[ "$TEST_METADATA" == unavailable ]]; then
      echo "PRIVATE_PROVIDER_DIAGNOSTIC" >&2; exit 56
    fi
    if [[ "$kind" == media && ( "$TEST_METADATA" == missing || ( "$TEST_METADATA" == mirror-missing && "$provider" == r2 ) || ( "$TEST_METADATA" == lost-after-prune && "$(grep -c '^restic forget' "$TEST_LOG")" != 0 ) ) ]]; then
      echo '[]'; exit 0
    fi
    tag="$(head -n1 "$file")"
    snapshot_path="$(tail -n1 "$file")"
    if [[ "$TEST_METADATA" == stale ]]; then tag="semel-$(date -u -d '4 days ago' +%Y%m%dT%H%M%SZ)"; fi
    if [[ "$kind" == media && "$TEST_METADATA" == mismatch ]]; then
      snapshot_path="$(dirname "$(dirname "$snapshot_path")")/run.BAD12345/media"
    fi
    python3 - "$tag" "$snapshot_path" <<'PYMOCK'
import datetime, json, sys
tag, path = sys.argv[1:3]
time = datetime.datetime.strptime(tag, "semel-%Y%m%dT%H%M%SZ").replace(tzinfo=datetime.timezone.utc)
print(json.dumps([{"id":"a"*64, "hostname":"semel-production", "tags":[tag],
                   "paths":[path], "time":time.isoformat()}]))
PYMOCK
    ;;
  forget) [[ "$metadata" == f && "$*" == *'--host semel-production --group-by host --keep-within 30d --keep-last 1 --prune'* ]];;
  *) exit 46;;
esac
MOCK
chmod 700 "$test_root/bin/"*
log="$test_root/ops.log"
output="$test_root/runner.log"
run() {
  local expected="$1" enabled="$2" external="$3" used="$4" fail_upload="$5" metadata="${6:-ok}" actual=0
  : > "$log"
  env -i PATH="$test_root/bin:/usr/bin:/bin" HOME="$test_root/home" \
    TEST_LOG="$log" TEST_ENABLED="$enabled" TEST_EXTERNAL="$external" \
    TEST_B2_USED="$used" TEST_FAIL_UPLOAD="$fail_upload" TEST_METADATA="$metadata" \
    bash "$test_root/runner.sh" > "$output" 2>&1 || actual=$?
  if [[ "$actual" != "$expected" ]]; then
    cat "$output" >&2
    [[ ! -f "$root/backup/last-run.log" ]] || cat "$root/backup/last-run.log" >&2
    cat "$log" >&2
    printf 'Expected exit %s, got %s\n' "$expected" "$actual" >&2
    exit 1
  fi
}
no_write() { ! grep -Eq '^restic (backup|forget) ' "$log"; }

printf '%s\n' 'B2_CAPS_CONFIRMED=0' >> "$root/backup/config.sh"
run 1 t f 0 f
grep -q "status = 'failed', reason = 'setup'" "$log"
! grep -q '^restic ' "$log"
cp "$test_root/default-config" "$root/backup/config.sh"

run 1 t f 0 f public
grep -q "status = 'failed', reason = 'setup'" "$log"
! grep -Eq '^(restic|dump) ' "$log"

run 0 f f 0 f
grep -q "status = 'skipped', reason = 'paused'" "$log"
[[ "$(grep -c '^restic cat ' "$log")" == 2 ]]
! grep -q '^dump ' "$log"
no_write

run 1 t t 0 f
grep -q "status = 'failed', reason = 'external_media'" "$log"
no_write

run 1 t f 9000000000 f
grep -q "status = 'failed', reason = 'budget'" "$log"
no_write

run 0 pause-before-transfer f 0 f
grep -q "status = 'skipped', reason = 'paused'" "$log"
[[ "$(grep -c '^dump ' "$log")" == 2 ]]
no_write

run 1 t f 0 t
grep -q "status = 'failed', reason = 'run_failed'" "$log"
[[ "$(grep -c '^restic backup ' "$log")" == 2 ]]
! grep -q '^restic forget ' "$log"

for defect in missing mismatch unavailable stale; do
  run 1 t f 0 f "$defect"
  grep -q "status = 'failed', reason = 'run_failed'" "$log"
  [[ "$(grep -c '^restic backup ' "$log")" == 2 ]]
  ! grep -q '^restic forget ' "$log"
  ! grep -q PRIVATE_PROVIDER_DIAGNOSTIC "$output"
done

# The old deployed release must not upload/prune when the verifier is missing.
mv "$root/current/scripts/check-backup-freshness.py" "$test_root/verifier.py"
run 1 t f 0 f
grep -q "status = 'failed', reason = 'setup'" "$log"
no_write
mv "$test_root/verifier.py" "$root/current/scripts/check-backup-freshness.py"

# Even B2 must not be pruned when a configured mirror lacks the current pair.
printf '%s\n' 'R2_BACKUP_BUCKET=test-mirror' >> "$root/backup/config.sh"
run 1 t f 0 f mirror-missing
grep -q "status = 'failed', reason = 'run_failed'" "$log"
[[ "$(grep -c '^restic backup ' "$log")" == 4 ]]
! grep -q '^restic forget ' "$log"
cp "$test_root/default-config" "$root/backup/config.sh"

run 0 pause-after-transfer f 0 f
grep -q "status = 'skipped', reason = 'paused'" "$log"
[[ "$(grep -c '^restic backup ' "$log")" == 2 ]]
! grep -q '^restic forget ' "$log"

run 1 t f 0 f lost-after-prune
grep -q "status = 'failed', reason = 'run_failed'" "$log"
[[ "$(grep -c '^restic forget ' "$log")" == 2 ]]

run 0 t f 0 f
grep -q "status = 'success', reason = NULL" "$log"
[[ "$(grep -c '^dump ' "$log")" == 2 ]]
[[ "$(grep -c '^restic backup ' "$log")" == 2 ]]
[[ "$(grep -c '^restic forget ' "$log")" == 2 ]]
[[ "$(grep -c '^restic snapshots ' "$log")" == 4 ]]
# The two metadata listings before pruning and two after are mandatory.
python3 - "$log" <<'ASSERT'
import sys
ops = [line.split()[1] for line in open(sys.argv[1]) if line.startswith("restic ")]
assert [o for o in ops if o in ("backup", "snapshots", "forget")] == [
    "backup", "backup", "snapshots", "snapshots", "forget", "forget", "snapshots", "snapshots"]
ASSERT
grep -q '"paired_utc_days_last_30":1' "$output"
grep -q 'restauration à vérifier séparément' "$output"
tags="$(sed -n 's/^restic backup .* --tag \([^ ]*\) .*/\1/p' "$log" | sort -u)"
[[ "$tags" =~ ^semel-[0-9]{8}T[0-9]{6}Z$ ]]
read -r saved_tag saved_path < "$root/backup/last-pair"
[[ "$saved_tag" == "$tags" && "$saved_path" =~ ^run\.[A-Za-z0-9]{8}$ ]]
mkdir "$test_root/restore-evidence"
(
  cd "$test_root/restore-evidence"
  printf 'app-dump\n' > postgresql.dump
  printf 'blob-dump\n' > media-blobs.dump
  sha256sum --check --status "$root/backup/last-pair.sha256"
  printf 'corruption\n' >> media-blobs.dump
  if sha256sum --check --status "$root/backup/last-pair.sha256"; then exit 1; fi
)
printf '%s\n' 'PASS: 15 synthetic orchestration scenarios; verified current pair before/after retention, 30-day coverage, and failure/pause guards.'
