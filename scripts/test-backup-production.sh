#!/usr/bin/env bash
# Offline test of the actual backup orchestration. Never run on the VDS.
set -Eeuo pipefail
umask 077
test_root="$(mktemp -d /tmp/semel-backup-test.XXXXXXXX)"
trap 'rm -rf -- "$test_root"' EXIT
repo="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
root="$test_root/semel"
mkdir -p "$root/backup" "$root/releases/0000000000000000000000000000000000000000" "$test_root/bin" "$test_root/home"
ln -s "$root/releases/0000000000000000000000000000000000000000" "$root/current"
# Only the application root is changed. No production .env, binaries, data, or credentials are used.
sed "s|/opt/semel|$root|g" "$repo/scripts/backup-production.sh" > "$test_root/runner.sh"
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
[[ "$*" == 'size semel-b2:test-backup --json' ]]
printf '{"bytes":%s}\n' "$TEST_B2_USED"
MOCK
cat > "$test_root/bin/restic" <<'MOCK'
#!/bin/bash
set -eu
case "$2" in rclone:semel-b2:test-backup/database | rclone:semel-b2:test-backup/media) ;; *) exit 45;; esac
printf 'restic %s %s %s\n' "$3" "$2" "${*:4}" >> "$TEST_LOG"
case "$3" in
  cat) [[ "$4" == config ]];;
  backup) [[ "$TEST_FAIL_UPLOAD" == f || "$2" == */database ]];;
  forget) [[ "$*" == *'--keep-within 30d --keep-last 1 --prune'* ]];;
  *) exit 46;;
esac
MOCK
chmod 700 "$test_root/bin/"*
log="$test_root/ops.log"
output="$test_root/runner.log"
run() {
  local expected="$1" enabled="$2" external="$3" used="$4" fail_upload="$5" actual=0
  : > "$log"
  env -i PATH="$test_root/bin:/usr/bin:/bin" HOME="$test_root/home" \
    TEST_LOG="$log" TEST_ENABLED="$enabled" TEST_EXTERNAL="$external" \
    TEST_B2_USED="$used" TEST_FAIL_UPLOAD="$fail_upload" \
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

run 0 t f 0 f
grep -q "status = 'success', reason = NULL" "$log"
[[ "$(grep -c '^dump ' "$log")" == 2 ]]
[[ "$(grep -c '^restic backup ' "$log")" == 2 ]]
[[ "$(grep -c '^restic forget ' "$log")" == 2 ]]
tags="$(sed -n 's/^restic backup .* --tag \([^ ]*\) .*/\1/p' "$log" | sort -u)"
[[ "$tags" =~ ^semel-[0-9]{8}T[0-9]{6}Z$ ]]
printf '%s\n' 'PASS: cap confirmation, initial and late pause, external-media guard, budget, failed transfer, shared tag and 30-day retention.'
