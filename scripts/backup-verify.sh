#!/usr/bin/env bash
# Run only under backup-maintain.sh. Never feed a restore to a live service.
set -Eeuo pipefail
umask 077
base=/opt/semel/backup
cd "$base"
source config.sh
[[ "$B2_CAPS_CONFIRMED" == 1 && -z "$MEDIA_SOURCE" && -z "$R2_BACKUP_BUCKET" ]]
exec 9>backup.lock
flock -n 9
step() { printf 'STEP %s\n' "$1" >&3; }
step inspect_pair
[[ -f last-pair && ! -L last-pair && -O last-pair ]]
read -r tag path < last-pair
[[ "$tag" =~ ^semel-[0-9]{8}T[0-9]{6}Z$ && "$path" =~ ^run\.[A-Za-z0-9]{8}$ ]]
[[ "$(df -B1 --output=avail . | tail -1)" -gt 2147483648 ]]
work="$(mktemp -d "$base/proof.XXXXXXXX")"
cid=
cleanup() {
  local rc=$?
  trap - EXIT
  if [[ "$cid" =~ ^[a-f0-9]{64}$ ]]; then
    docker rm -fv "$cid" >/dev/null || rc=1
  fi
  rm -rf -- "$work" || rc=1
  if ((rc == 0)); then printf '%s\n' "$tag" > restore-ok; fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 143' HUP INT TERM
kit="$(dirname "$(realpath -e "${BASH_SOURCE[0]}")")"
[[ "$kit" =~ ^/opt/semel/backup/kit\.[a-zA-Z0-9]{8}$ && -O "$kit" ]]
python3 -I "$kit/check-b2-private.py" "$B2_BACKUP_BUCKET" --restic-config "$work/transport.conf"
export RCLONE_CONFIG="$work/transport.conf"
repo="rclone:semel-recovery:$B2_BACKUP_BUCKET"
python3 -I "$kit/check-backup-freshness.py" --database-repo "$repo/database" \
  --media-repo "$repo/media" --expected-tag "$tag" --expected-run "$path"
step restore_archives
for kind in database media; do
  id="$(restic --no-cache -r "$repo/$kind" snapshots --json --host semel-production --tag "$tag" |
    python3 -I -c 'import json,sys; row,=json.load(sys.stdin); print(row["id"])')"
  [[ "$id" =~ ^[0-9a-f]{64}$ ]]
  restic --no-cache -r "$repo/$kind" restore "$id" --target "$work/$kind" --verify
done
step compare_bytes
for file in postgresql.dump media-blobs.dump; do
  mapfile -t found < <(find "$work" -type f -name "$file")
  [[ "${#found[@]}" == 1 ]]
  ln "${found[0]}" "$work/$file"
done
(cd "$work"; sha256sum -c "$base/last-pair.sha256")
step isolated_postgres
# Copy only the image identifier of the running PG17 instance. No volumes,
# network, credentials or environment inherited from the production DB.
source_id="$(docker ps -q --no-trunc --filter label=com.docker.compose.project=semel --filter label=com.docker.compose.service=db)"
[[ "$source_id" =~ ^[a-f0-9]{64}$ ]]
image="$(docker inspect --format '{{.Image}}' "$source_id")"
[[ "$image" =~ ^sha256:[a-f0-9]{64}$ ]]
expected="$(docker exec "$source_id" sh -ec 'PGOPTIONS="-c default_transaction_read_only=on -c statement_timeout=5000" psql -XqAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT count(*) FROM drizzle.__drizzle_migrations"')"
[[ "$expected" =~ ^[1-9][0-9]*$ ]]
cid="$(docker run -d --network none --log-driver none --memory 768m --cpus 1 --pids-limit 128 \
  --security-opt no-new-privileges --tmpfs /var/lib/postgresql/data:rw,nosuid,nodev,size=512m \
  -e POSTGRES_DB=proof -e POSTGRES_HOST_AUTH_METHOD=trust "$image" postgres -c listen_addresses=)"
[[ "$cid" =~ ^[a-f0-9]{64}$ && "$cid" != "$source_id" ]]
[[ "$(docker inspect --format '{{.HostConfig.NetworkMode}}' "$cid")" == none ]]
# Wait for the final postgres process, not the temporary initdb server.
for _ in {1..60}; do
  if docker exec "$cid" sh -ec 'test "$(cat /proc/1/comm)" = postgres && pg_isready -q -U postgres -d proof'; then break; fi
  sleep 1
done
q() { docker exec -i "$cid" psql -XqAt -U postgres -d proof -v ON_ERROR_STOP=1 -c "$1"; }
[[ "$(q 'SHOW server_version_num;')" =~ ^17[0-9]{4}$ ]]
restore() {
  docker exec -i "$cid" pg_restore -U postgres -d proof --exit-on-error --no-owner --no-privileges "$@"
}
step import
restore --section=pre-data < "$work/postgresql.dump"
restore --section=data < "$work/postgresql.dump"
restore --section=data < "$work/media-blobs.dump"
restore --section=post-data < "$work/postgresql.dump"
step validate_migrations
restored="$(q 'SELECT count(*) FROM drizzle.__drizzle_migrations;')"
[[ "$restored" =~ ^[1-9][0-9]*$ && "$restored" -le "$expected" ]]
if [[ "$restored" != "$expected" ]]; then
  # Only the staged transport proof may predate upgrades. Current proofs require parity.
  [[ "${1:-}" == --historical-transport ]]
  step historical_prefix
fi
history="SELECT created_at,hash FROM drizzle.__drizzle_migrations ORDER BY id LIMIT $restored"
actual_hash="$(q "$history" | sha256sum)"
live_hash="$(docker exec "$source_id" sh -ec 'PGOPTIONS="-c default_transaction_read_only=on -c statement_timeout=5000" psql -XqAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1"' sh "$history" | sha256sum)"
[[ "$actual_hash" == "$live_hash" ]]
step validate_content
[[ "$(q "SELECT EXISTS(SELECT FROM public.products) AND EXISTS(SELECT FROM public.users)
  AND NOT EXISTS(SELECT FROM public.files) AND EXISTS(SELECT FROM public.production_backup_control)
  AND EXISTS(SELECT FROM public.production_backup_activity)
;")" == t ]]
step validate_media
[[ "$(q "SELECT (SELECT bool_and(data_base64 IS NOT NULL AND octet_length(decode(data_base64,'base64'))>0) FROM public.media_blobs)
;")" == t ]]
step validate_documents
[[ "$(q "SELECT NOT EXISTS(SELECT FROM public.order_documents WHERE private_jpeg IS NOT NULL AND octet_length(private_jpeg)=0);")" == t ]]
step validated
