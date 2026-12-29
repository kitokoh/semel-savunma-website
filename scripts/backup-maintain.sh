#!/usr/bin/env bash
# Installed outside the application release tree. No provider secrets on argv.
set -Eeuo pipefail
set +x
umask 077
export LC_ALL=C
base=/opt/semel/backup
cd "$base"
[[ ! -L "$base" && -O "$base" && "$(stat -c %a .)" == 700 ]]
kit="$(realpath -e active)"
[[ "$kit" =~ ^/opt/semel/backup/kit\.[a-zA-Z0-9]{8}$ && -O "$kit" ]]
export PATH="$kit/bin:/usr/local/bin:/usr/bin:/bin"
export RCLONE_CONFIG="$base/rclone.conf" RESTIC_PASSWORD_FILE="$base/restic-password"
unset RESTIC_PASSWORD RESTIC_PASSWORD_COMMAND RESTIC_REPOSITORY RESTIC_REPOSITORY_FILE
# Keep private errors on the server, return only fixed progress indicators.
exec 3>&1
exec >>maintenance.log 2>&1
exec 8>maintenance.lock
flock -n 8
step() { printf 'STEP %s\n' "$1" >&3; }
op="${1:?}"
release="$(realpath -e /opt/semel/current)"
[[ "$release" =~ ^/opt/semel/releases/[a-f0-9]{40}$ ]]
compose=(docker compose --project-name semel --env-file /opt/semel/.env -f "$release/docker-compose.production.yml")
sql() {
  "${compose[@]}" exec -T db sh -ec 'exec psql -X -qAt -v ON_ERROR_STOP=1 --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" -c "$1"' sh "$1"
}
case "$op" in
  prepare)
    step tools
    restic version
    rclone version
    for program in docker python3 openssl ssh-keygen flock; do command -v "$program"; done
    step measure
    [[ "$(sql 'SELECT NOT enabled AND NOT EXISTS(SELECT FROM public.files) FROM production_backup_control WHERE id=1;')" == t ]]
    [[ "$(df -B1 --output=avail . | tail -1)" -gt 2147483648 ]]
    # Count an actual custom export in a pipe. No plaintext archive is retained.
    bytes="$(timeout 120 "${compose[@]}" exec -T db sh -ec 'exec pg_dump -Fc --lock-wait-timeout=5s -U "$POSTGRES_USER" -d "$POSTGRES_DB"' | wc -c)"
    [[ "$bytes" =~ ^[0-9]{1,10}$ && "$bytes" -gt 0 && "$bytes" -le 100000000 ]]
    printf '%s\n' "$bytes" > measured-bytes
    step thirty_day_margin
    if [[ -s config.sh && -s rclone.conf && -s restic-password && ! -e wrap.pem ]]; then
      step configured
      printf 'OK prepare\n' >&3
      exit 0
    fi
    if [[ ! -s wrap.pem ]]; then
      openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out wrap.pem
    fi
    [[ -O wrap.pem && ! -L wrap.pem && "$(stat -c %a wrap.pem)" == 600 ]]
    pub="$(openssl pkey -in wrap.pem -pubout -outform DER | base64 -w0)"
    printf 'WRAPPING_PUBLIC %s\n' "$pub" >&3
    ;;
  connect)
    step unseal
    IFS= read -r envelope
    IFS= read -r public
    IFS= read -r pinned
    IFS= read -r diagnostic
    [[ -z "$pinned" || "$pinned" =~ ^[a-f0-9]{24}$ ]]
    [[ -z "$diagnostic" || "$diagnostic" =~ ^[A-Za-z0-9+/=]{500,640}$ ]]
    [[ "$public" =~ ^[A-Za-z0-9+/]{68}$ && "$envelope" =~ ^[A-Za-z0-9+/]{512}$ ]]
    [[ -O wrap.pem && ! -L wrap.pem && "$(stat -c %a wrap.pem)" == 600 ]]
    [[ "$(sql 'SELECT NOT enabled FROM production_backup_control WHERE id=1;')" == t ]]
    # Never replace an existing credential on a retry.
    work="$(mktemp -d setup.XXXXXXXX)"
    trap 'rm -rf -- "$work"' EXIT
    printf '%s' "$envelope" | base64 -d | openssl pkeyutl -decrypt -inkey wrap.pem \
      -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -pkeyopt rsa_mgf1_md:sha256 > "$work/payload"
    unset envelope
    python3 -I - "$work" <<'PY'
import pathlib, re, sys
folder = pathlib.Path(sys.argv[1])
bucket, account, key, password = (folder / "payload").read_text(encoding="ascii").splitlines()
assert re.fullmatch(r"semel-savunma-archives-[a-f0-9]{6}", bucket)
assert re.fullmatch(r"[a-zA-Z0-9]{12,64}", account)
assert re.fullmatch(r"[A-Za-z0-9+/=_-]{20,128}", key)
assert re.fullmatch(r"[a-f0-9]{64}", password)
(folder / "rclone.conf").write_text(f"[semel-b2]\ntype = b2\naccount = {account}\nkey = {key}\n")
(folder / "restic-password").write_text(password + "\n")
(folder / "config.sh").write_text(f"B2_CAPS_CONFIRMED=1\nB2_BACKUP_BUCKET={bucket}\nMAX_B2_BYTES=8500000000\nMEDIA_SOURCE=''\nR2_BACKUP_BUCKET=''\n")
PY
    if [[ -n "$pinned" ]]; then
      printf 'export SEMEL_B2_CONSOLE_ID=%s\n' "$pinned" >> "$work/config.sh"
    fi
    source "$work/config.sh"
    step private_bucket
    SEMEL_B2_DIAGNOSTIC_PUBLIC="$diagnostic" RCLONE_CONFIG="$base/$work/rclone.conf" \
      python3 -I "$kit/check-b2-private.py" "$B2_BACKUP_BUCKET" >&3
    step quota
    if [[ ! -e config.sh ]]; then
      RCLONE_CONFIG="$base/$work/rclone.conf" rclone size "semel-b2:$B2_BACKUP_BUCKET" --b2-versions --json |
        python3 -I -c 'import json,sys; r=json.load(sys.stdin); sys.exit(int(r["count"]!=0 or r["bytes"]!=0))'
    fi
    for file in restic-password rclone.conf config.sh; do
      if [[ -e "$file" ]]; then
        [[ -O "$file" && ! -L "$file" && "$(stat -c %a "$file")" == 600 ]]
        cmp -s "$file" "$work/$file"
      else
        ln "$work/$file" "$file"
      fi
    done
    init_error() {
      step repo_error
      SEMEL_B2_DIAGNOSTIC_PUBLIC="$diagnostic" python3 -I "$kit/check-b2-private.py" \
        --init-error < "$work/init-error" >&3
      exit 1
    }
    for dataset in database media; do
      step "init_$dataset"
      repo="rclone:semel-b2:$B2_BACKUP_BUCKET/$dataset"
      # A failed password or a partial repository must not trigger another init.
      rclone lsf "semel-b2:$B2_BACKUP_BUCKET" --recursive --files-only \
        --include "/$dataset/**" --b2-versions > "$work/list" 2>"$work/init-error" || init_error
      if [[ ! -s "$work/list" ]]; then
        step "create_$dataset"
        restic -r "$repo" init --repository-version 2 2>"$work/init-error" || init_error
      fi
      step "read_$dataset"
      restic -r "$repo" cat config >/dev/null 2>"$work/init-error" || init_error
    done
    step preflight
    bash "$kit/backup-production.sh" </dev/null
    [[ "$(sql 'SELECT ready AND NOT enabled FROM production_backup_control WHERE id=1;')" == t ]]
    step restricted_key
    auth="$HOME/.ssh/authorized_keys"
    [[ -O "$auth" && ! -L "$auth" && -f "$auth" ]]
    printf 'ssh-ed25519 %s\n' "$public" > "$work/key.pub"
    ssh-keygen -lf "$work/key.pub" >/dev/null
    rule="restrict,command=\"/opt/semel/backup/active/backup-maintain.sh daily\" ssh-ed25519 $public semel-backup-only"
    if ! grep -Fxq "$rule" "$auth"; then
      ! grep -Fq "$public" "$auth" || exit 1
      ! grep -Fq ' semel-backup-only' "$auth" || exit 1
      printf '\n%s\n' "$rule" >> "$auth"
    fi
    grep -Fxq "$rule" "$auth"
    rm -- wrap.pem
    ;;
  first-backup)
    step enable_first_test
    [[ "$(sql 'SELECT ready AND NOT enabled FROM production_backup_control WHERE id=1;')" == t ]]
    pause_on_failure() {
      rc=$?
      if ((rc)); then
        sql "WITH changed AS (UPDATE production_backup_control SET enabled=false WHERE id=1 AND enabled RETURNING id)
          INSERT INTO production_backup_activity(status,finished_at) SELECT 'disabled',now() FROM changed;"
      fi
      exit "$rc"
    }
    trap pause_on_failure EXIT
    trap 'exit 143' TERM HUP INT
    [[ "$(sql "WITH changed AS (UPDATE production_backup_control SET enabled=true WHERE id=1 AND ready AND NOT enabled RETURNING id)
      INSERT INTO production_backup_activity(status,finished_at) SELECT 'enabled',now() FROM changed RETURNING status;")" == enabled ]]
    step upload
    bash "$kit/backup-production.sh" </dev/null
    step restore
    bash "$kit/backup-verify.sh" </dev/null
    step proof_complete
    trap - EXIT HUP INT TERM
    ;;
  verify-restore)
    step restore
    bash "$kit/backup-verify.sh" </dev/null
    step proof_complete
    ;;
  daily)
    # This is the only entry point allowed by the dedicated key. Ignore stdin.
    [[ "${SSH_ORIGINAL_COMMAND:-}" == 'semel-backup' ]]
    [[ -s restore-ok ]]
    step daily
    bash "$kit/backup-production.sh" </dev/null
    [[ "$(sql "SELECT status FROM production_backup_activity WHERE status IN ('running','failed','skipped','success') ORDER BY started_at DESC, id DESC LIMIT 1;")" == success ]]
    ;;
  *) exit 2 ;;
esac
printf 'OK %s\n' "$op" >&3
