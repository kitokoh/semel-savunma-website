#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
bin=/usr/lib/postgresql/17/bin
work="$(mktemp -d)"
cd "$work"
export PGHOST="$work" PGUSER=postgres PGDATABASE=postgres
"$bin/initdb" -D db --auth-local=trust --auth-host=reject >/dev/null
"$bin/pg_ctl" -D db -o "-c listen_addresses='' -c unix_socket_directories=$work" -l pg.log -w start
"$bin/psql" -X -v ON_ERROR_STOP=1 <<'SQL'
CREATE SCHEMA drizzle;
CREATE TABLE drizzle.__drizzle_migrations AS SELECT 1 AS id;
CREATE TABLE media_blobs (media_id uuid PRIMARY KEY, data_base64 text NOT NULL);
INSERT INTO media_blobs VALUES (gen_random_uuid(), 'AQID');
CREATE TABLE order_documents (private_jpeg bytea);
INSERT INTO order_documents VALUES (decode('ffd8ffd9','hex'));
CREATE TABLE quote_mail_queue (quote_id uuid PRIMARY KEY, completed_at timestamptz, result text);
INSERT INTO quote_mail_queue VALUES (gen_random_uuid(),now(),'received'),(gen_random_uuid(),null,null);
SQL
for table in users products production_backup_control production_backup_activity production_release_control production_release_decisions; do
  "$bin/psql" -X -v ON_ERROR_STOP=1 -c "CREATE TABLE $table (id integer)"
done
"$bin/pg_dump" -Fc --exclude-table-data=public.media_blobs > database.dump
"$bin/pg_dump" -Fc --data-only --table=public.media_blobs > media.dump
mkdir recovered
cp database.dump recovered/postgresql.dump
cp media.dump recovered/media-blobs.dump
(cd recovered && sha256sum postgresql.dump media-blobs.dump) > last-pair.sha256
INSERT_EMPTY="INSERT INTO media_blobs VALUES (gen_random_uuid(), '');"
"$bin/psql" -X -v ON_ERROR_STOP=1 -c "$INSERT_EMPTY"
"$bin/pg_dump" -Fc --data-only --table=public.media_blobs > empty-object.dump
"$bin/pg_ctl" -D db -w stop
openssl rand -hex 32 > key
for file in database.dump media.dump; do
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in "$file" -out "$file.enc" -pass file:key
  sha256sum "$file.enc" > "$file.enc.sha256"
done
EXPECTED_MIGRATIONS=1 bash /scripts/restore-proof-offserver.sh database.dump.enc key "$bin" media.dump.enc last-pair.sha256 | tee proof.log
grep -Fxq PREUVE_RESTAURATION_OK proof.log
grep -Fq '1 objets, 3 octets' proof.log
grep -Fq '2 tâches, 1 en attente' proof.log

# An inherited libpq address must not override the local proof socket.
PGHOSTADDR=192.0.2.1 PGCONNECT_TIMEOUT=2 EXPECTED_MIGRATIONS=1 bash /scripts/restore-proof-offserver.sh \
  --restic-pair recovered last-pair.sha256 "$bin" > restic.log
grep -Fxq PREUVE_RESTAURATION_OK restic.log
grep -Fq '1 objets, 3 octets' restic.log
cp empty-object.dump recovered/media-blobs.dump
if bash /scripts/restore-proof-offserver.sh --restic-pair recovered last-pair.sha256 "$bin" > refusal.log 2>&1; then exit 1; fi
grep -Fq 'Paire Restic incohérente' refusal.log
(cd recovered && sha256sum postgresql.dump media-blobs.dump) > last-pair.sha256
if bash /scripts/restore-proof-offserver.sh --restic-pair recovered last-pair.sha256 "$bin" > refusal.log 2>&1; then exit 1; fi
grep -Fq 'Objet vide' refusal.log
echo 'PASS: Restic pair, mixed snapshots and empty objects.'
