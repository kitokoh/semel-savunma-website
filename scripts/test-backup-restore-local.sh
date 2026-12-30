#!/usr/bin/env bash
# Optional integration test: real PostgreSQL 17 and local Restic, synthetic data only.
set -Eeuo pipefail
umask 077

usage() {
  echo 'Usage: bash scripts/test-backup-restore-local.sh /usr/lib/postgresql/17/bin /usr/bin/restic'
  echo 'Requires Linux, an unprivileged account, PostgreSQL 17, and Restic with restore --verify.'
  echo 'The runner must permit private Unix sockets. No TCP, VDS, or remote storage is used.'
}
if [[ "${1:-}" == --help ]]; then usage; exit 0; fi
if [[ "$#" != 2 || "$1" != /* || "$2" != /* ]]; then usage >&2; exit 2; fi
if (( EUID == 0 )); then echo 'Use an unprivileged Linux account.' >&2; exit 2; fi
pg_bin="$(realpath -e -- "$1")"
restic_bin="$(realpath -e -- "$2")"
test_repo="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
[[ -f "$test_repo/scripts/backup-production.sh" && -x "$restic_bin" ]]
for bin in initdb pg_ctl postgres createdb pg_dump pg_restore psql; do
  [[ -x "$pg_bin/$bin" ]] || { printf 'Missing PostgreSQL 17 binary: %s\n' "$bin" >&2; exit 2; }
done

# Drop ambient PG*, RESTIC*, B2/R2 secrets, proxies, profiles, and provider settings.
env -i PATH=/usr/bin:/bin LANG=C bash --noprofile --norc -s -- "$pg_bin" "$restic_bin" "$test_repo" <<'TEST'
set -Eeuo pipefail
umask 077
export PGBIN="$1" RESTIC_REAL="$2"
repo="$3"
[[ "$("$PGBIN/postgres" --version)" =~ [[:space:]]17\. ]] || { echo 'PostgreSQL server 17 is required.' >&2; exit 2; }
[[ "$("$PGBIN/pg_dump" --version)" =~ [[:space:]]17\. ]] || { echo 'PostgreSQL pg_dump 17 is required.' >&2; exit 2; }
restore_help="$("$RESTIC_REAL" restore --help)"
[[ "$restore_help" == *--verify* ]] || { echo 'Restic restore --verify is required.' >&2; exit 2; }

t="$(mktemp -d /tmp/semel-pg-restore.XXXXXXXX)"
cleanup() {
  local exit_code=$?
  trap - EXIT
  if [[ -f "$t/pgdata/postmaster.pid" ]]; then
    "$PGBIN/pg_ctl" -D "$t/pgdata" -m immediate -w stop >/dev/null 2>&1 || {
      echo 'Could not stop the synthetic PostgreSQL cluster; refusing to remove its directory.' >&2
      exit 1
    }
  fi
  rm -rf -- "$t"
  exit "$exit_code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
export TEST="$t" HOME="$t/home" XDG_CACHE_HOME="$t/cache"
export PGHOST="$t/sock" PGPORT=52781 PGUSER=postgres PGDATABASE=fixture
release="$t/semel/releases/0000000000000000000000000000000000000000"
mkdir -p -- "$PGHOST" "$HOME" "$XDG_CACHE_HOME" "$t/bin" "$t/repos" "$t/semel/backup" "$release/scripts"
ln -s -- "$release" "$t/semel/current"

"$PGBIN/initdb" -D "$t/pgdata" -U postgres --auth-local=trust --auth-host=reject >/dev/null
# Private temporary Unix socket only. No TCP listener, even on loopback.
"$PGBIN/pg_ctl" -D "$t/pgdata" \
  -o "-c listen_addresses='' -c unix_socket_directories=$PGHOST -p $PGPORT" \
  -l "$t/postgres.log" -w start >/dev/null || { cat "$t/postgres.log" >&2; exit 1; }
"$PGBIN/createdb" fixture
"$PGBIN/createdb" recovered
# Apply the backup control and shipment photo migrations to synthetic tables.
"$PGBIN/psql" -Xq -v ON_ERROR_STOP=1 -f "$repo/drizzle/migrations/0055_backup_administration.sql"
"$PGBIN/psql" -Xq -v ON_ERROR_STOP=1 <<'SQL'
CREATE SCHEMA drizzle;
CREATE TABLE drizzle.__drizzle_migrations AS SELECT 1 AS id;
CREATE TABLE public.users (id integer);
CREATE TABLE public.products (id integer);
CREATE TABLE public.production_release_control (id integer);
CREATE TABLE public.production_release_decisions (id integer);
CREATE TABLE public.quote_mail_queue (id integer, completed_at timestamptz);
INSERT INTO public.quote_mail_queue VALUES (1,NULL),(2,now());
CREATE TABLE public.files (id integer PRIMARY KEY);
CREATE TABLE public.order_documents (id integer PRIMARY KEY, storage_key text, content_type text);
CREATE TABLE public.media (id uuid PRIMARY KEY, generation text NOT NULL);
INSERT INTO public.media VALUES ('11111111-1111-4111-8111-111111111111', 'before');
SQL
"$PGBIN/psql" -Xq -v ON_ERROR_STOP=1 -f "$repo/drizzle/migrations/0003_complete_stellaris.sql"
"$PGBIN/psql" -Xq -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO public.media_blobs (media_id, data_base64)
  SELECT id, encode(decode('000102ff', 'hex'), 'base64') FROM public.media;
UPDATE public.production_backup_control SET enabled = true WHERE id = 1;
SQL
"$PGBIN/psql" -Xq -v ON_ERROR_STOP=1 -f "$repo/drizzle/migrations/0063_private_shipment_photo.sql"
"$PGBIN/psql" -Xq -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO public.order_documents (id, content_type, private_jpeg)
VALUES (1, 'image/jpeg', decode('ffd81234ffd9','hex'));
SQL

printf '%s\n' 'B2_CAPS_CONFIRMED=1' 'B2_BACKUP_BUCKET=test-backup' > "$t/semel/backup/config.sh"
touch "$t/semel/backup/rclone.conf"
export RESTIC_PASSWORD_FILE="$t/semel/backup/restic-password"
printf '%s\n' 'synthetic fixture password' > "$RESTIC_PASSWORD_FILE"
for kind in database media; do "$RESTIC_REAL" -r "$t/repos/$kind" init --quiet; done

# Shadow the only provider/container entry points; nothing falls back to real Docker or rclone.
cat > "$t/bin/docker" <<'MOCK'
#!/bin/bash
set -Eeuo pipefail
expected=(compose --project-name semel --env-file "$TEST/semel/.env" -f "$TEST/semel/releases/0000000000000000000000000000000000000000/docker-compose.production.yml" exec -T db)
for arg in "${expected[@]}"; do [[ "$1" == "$arg" ]]; shift; done
case "$1" in
  sh)
    case "$3" in
      'exec pg_dump '*)
        if [[ "$*" == *--exclude-table-data=public.media_blobs* ]]; then
          # Commit after the orchestration exports its snapshot, before either dump.
          "$PGBIN/psql" -Xq -v ON_ERROR_STOP=1 -c "BEGIN; UPDATE public.media SET generation='after'; UPDATE public.media_blobs SET data_base64=encode(decode('deadbeef','hex'),'base64'); COMMIT;" </dev/null
        fi;;
      'exec psql -X '*) ;;
      *) exit 42;;
    esac
    export POSTGRES_USER="$PGUSER" POSTGRES_DB="$PGDATABASE" PATH="$PGBIN:$PATH"
    exec "$@";;
  pg_restore) [[ "$#" == 2 && "$2" == --list ]]; exec "$PGBIN/$1" "${@:2}";;
  *) exit 43;;
esac
MOCK
cat > "$t/bin/restic" <<'MOCK'
#!/bin/bash
set -Eeuo pipefail
flags=()
if [[ "$1" == --no-lock && "$2" == --no-cache ]]; then flags=("$1" "$2"); shift 2; fi
[[ "$1" == -r && "$2" =~ ^rclone:semel-b2:test-backup/(database|media)$ ]]
kind="${BASH_REMATCH[1]}"
exec "$RESTIC_REAL" "${flags[@]}" -r "$TEST/repos/$kind" "${@:3}"
MOCK
cat > "$t/bin/rclone" <<'MOCK'
#!/bin/bash
set -Eeuo pipefail
[[ "$*" == 'size semel-b2:test-backup --b2-versions --json' ]]
printf '{"bytes":%s}\n' "$(du -sb -- "$TEST/repos" | cut -f1)"
MOCK
chmod 700 "$t/bin/"*

# Exercise the production script unchanged except for the /opt/semel test root.
sed "s|/opt/semel|$t/semel|g" "$repo/scripts/backup-production.sh" > "$t/runner.sh"
sed "s|/opt/semel|$t/semel|g" "$repo/scripts/check-backup-freshness.py" > "$release/scripts/check-backup-freshness.py"
printf '%s\n' 'import sys' 'sys.exit(0 if sys.argv[1:] == ["test-backup"] else 1)' > "$release/scripts/check-b2-private.py"
export PATH="$t/bin:$PATH"
bash "$t/runner.sh" || {
  [[ ! -f "$t/semel/backup/last-run.log" ]] || cat "$t/semel/backup/last-run.log" >&2
  exit 1
}

tags=()
for kind in database media; do
  "$RESTIC_REAL" -r "$t/repos/$kind" check --read-data --quiet
  tags+=("$("$RESTIC_REAL" -r "$t/repos/$kind" snapshots --json | python3 -c 'import sys,json; snapshots=json.load(sys.stdin); assert len(snapshots)==1 and len(snapshots[0]["tags"])==1; print(snapshots[0]["tags"][0])')")
  "$RESTIC_REAL" -r "$t/repos/$kind" restore latest --target "$t/restore/$kind" --verify --quiet
done
[[ "${tags[0]}" == "${tags[1]}" && "${tags[0]}" =~ ^semel-[0-9]{8}T[0-9]{6}Z$ ]]

# Prove that the original producer manifest covers both restored files exactly.
mkdir "$t/paired"
ln "$t/restore/database/database/postgresql.dump" "$t/paired/postgresql.dump"
ln "$t/restore/media/media/media-blobs.dump" "$t/paired/media-blobs.dump"
EXPECTED_MIGRATIONS=1 bash "$repo/scripts/restore-proof-offserver.sh" --restic-pair \
  "$t/paired" "$t/semel/backup/last-pair.sha256" "$PGBIN" > "$t/proof.log"
grep -Fxq PREUVE_RESTAURATION_OK "$t/proof.log"
grep -Fq '2 tâches, 1 en attente' "$t/proof.log"
echo 'PASS: both Restic restores match the original manifest and pass the off-server drill.'

sql() { "$PGBIN/psql" -XAt -v ON_ERROR_STOP=1 -d "$1" -c "$2"; }
restore() { "$PGBIN/pg_restore" --exit-on-error --no-owner --no-privileges --dbname recovered "$1"; }
restore "$t/restore/database/database/postgresql.dump"
# Private shipment bytes live with the order, not in the public media dump.
[[ "$(sql recovered "SELECT encode(private_jpeg,'hex') FROM public.order_documents WHERE id=1 AND storage_key IS NULL")" == 'ffd81234ffd9' ]]
[[ "$(sql recovered 'SELECT COUNT(*) FROM public.media_blobs')" == 0 ]]
restore "$t/restore/media/media/media-blobs.dump"
generation="SELECT generation || ':' || encode(decode(data_base64,'base64'),'hex') FROM public.media m JOIN public.media_blobs b ON m.id=b.media_id"
[[ "$(sql recovered "$generation")" == 'before:000102ff' ]]
[[ "$(sql fixture "$generation")" == 'after:deadbeef' ]]
[[ "$(sql fixture 'SELECT status FROM public.production_backup_activity')" == success ]]
echo 'PASS: consistent synthetic database/media snapshot, verified Restic archives and independent PostgreSQL restore.'
echo 'PASS: private shipment bytes recovered from the database archive alone.'
TEST
