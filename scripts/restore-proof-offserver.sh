#!/usr/bin/env bash
# Off-server restore proof (issue #77).
#
# Restores a verified pair of recovered Restic dumps or an encrypted backup into a throwaway PostgreSQL 17
# cluster on an isolated machine. Never connects to production, never prints
# row contents, never leaves the decrypted dump behind.
#
# Usage:
#   restore-proof-offserver.sh <database.dump.enc> <key-file> <pg-bin-dir>
#   restore-proof-offserver.sh <database.dump.enc> <key-file> <pg-bin-dir> <media-blobs.dump.enc> <trusted-pair.sha256>
#
# A complete proof needs the media archive and the trusted pair manifest
# written by the backup run (hashes of the two plain dumps). Without the
# media archive, the script only reports a partial result: BASE_SEULE_OK.
#
# The encrypted archive is produced with:
#   openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -in postgresql.dump -out postgresql.dump.enc -pass file:KEY
# and must be accompanied by <archive>.sha256 containing the SHA-256 of the
# encrypted file (first field of `sha256sum` output).
set -Eeuo pipefail
umask 077

usage() {
  echo 'Usage: restore-proof-offserver.sh <database.dump.enc> <key-file> <pg-bin-dir>'
  echo '   or: restore-proof-offserver.sh <database.dump.enc> <key-file> <pg-bin-dir> <media-blobs.dump.enc> <trusted-pair.sha256>'
  echo '   or: restore-proof-offserver.sh --restic-pair <recovered-dir> <trusted-pair.sha256> <pg-bin-dir>'
  echo 'Restores into a throwaway PostgreSQL 17 cluster; never touches production.'
}

if [[ "${1:-}" == --help ]]; then usage; exit 0; fi
# Never let a libpq service, hostaddr or inherited connection settings
# override the private Unix socket selected below.
unset PGHOSTADDR PGSERVICE PGSERVICEFILE PGOPTIONS PGPASSWORD PGPASSFILE PGREQUIREPEER PGTARGETSESSIONATTRS
pair=
media_archive=""
restic_pair=0
if [[ "${1:-}" == --restic-pair ]]; then
  [[ "$#" == 4 ]] || { usage >&2; exit 2; }
  restic_pair=1
  pair="$3"
  pg_bin="$(realpath -e -- "$4")"
  db_archive="$2/postgresql.dump"
  media_archive="$2/media-blobs.dump"
  for file in "$db_archive" "$media_archive" "$pair"; do
    [[ -f "$file" && -s "$file" && ! -L "$file" ]] || { echo "Paire Restic absente ou vide." >&2; exit 2; }
  done
else
  if [[ "$#" -lt 3 || "$#" -gt 5 ]]; then usage >&2; exit 2; fi
  if [[ "$#" -eq 4 ]]; then
    echo "Manifeste de paire absent : une archive médias exige le manifeste de paire pour prouver la même sauvegarde." >&2
    exit 2
  fi
  [[ -f "$1" && -s "$1" && ! -L "$1" ]] || { echo "Archive absente ou vide." >&2; exit 2; }
  if [[ "$#" -eq 5 ]]; then
    [[ -f "$4" && -s "$4" && ! -L "$4" ]] || { echo "Archive médias absente ou vide." >&2; exit 2; }
    [[ -f "$5" && -s "$5" && ! -L "$5" ]] || { echo "Manifeste de paire absent ou vide." >&2; exit 2; }
  fi
  db_archive="$(realpath -e -- "$1")"
  key_file="$(realpath -e -- "$2")"
  pg_bin="$(realpath -e -- "$3")"
  if [[ "$#" -eq 5 ]]; then
    media_archive="$(realpath -e -- "$4")"
    pair="$(realpath -e -- "$5")"
  fi
  [[ -f "$key_file" && -s "$key_file" && ! -L "$key_file" ]] || { echo "Clé absente ou vide." >&2; exit 2; }
  command -v openssl >/dev/null || { echo "openssl requis." >&2; exit 2; }
fi
[[ -d "$pg_bin" ]] || { echo "Répertoire PostgreSQL introuvable." >&2; exit 2; }
for bin in initdb pg_ctl postgres createdb pg_restore psql; do
  [[ -x "$pg_bin/$bin" ]] || { echo "Binaire PostgreSQL 17 manquant : $bin" >&2; exit 2; }
done
[[ "$("$pg_bin/postgres" --version)" =~ [[:space:]]17\. ]] || { echo "PostgreSQL 17 requis." >&2; exit 2; }

verify_sidecar() {
  local archive="$1" sidecar="$1.sha256" expected actual
  [[ -f "$sidecar" ]] || { echo "Empreinte SHA-256 absente : $(basename "$sidecar")" >&2; exit 1; }
  expected="$(awk 'NR==1 {print $1}' "$sidecar")"
  [[ "$expected" =~ ^[0-9a-f]{64}$ ]] || { echo "Empreinte SHA-256 invalide." >&2; exit 1; }
  actual="$(sha256sum -- "$archive" | cut -d' ' -f1)"
  [[ "$expected" == "$actual" ]] || { echo "Empreinte SHA-256 différente : archive altérée ou incomplète." >&2; exit 1; }
}

decrypt() {
  local archive="$1" target="$2"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in "$archive" -out "$target" -pass "file:$key_file" 2>/dev/null ||
    { echo "Déchiffrement impossible : clé incorrecte ou archive corrompue." >&2; exit 1; }
  [[ -s "$target" ]] || { echo "Archive déchiffrée vide." >&2; exit 1; }
}

if [[ "$restic_pair" == 0 ]]; then
  verify_sidecar "$db_archive"
  if [[ -n "$media_archive" ]]; then
    verify_sidecar "$media_archive"
  fi
fi

work="$(mktemp -d "${TMPDIR:-/tmp}/semel-restore-proof.XXXXXXXX")"
cleanup() {
  local code=$?
  trap - EXIT
  if [[ -f "$work/pgdata/postmaster.pid" ]]; then
    "$pg_bin/pg_ctl" -D "$work/pgdata" -m immediate -w stop >/dev/null 2>&1 || true
  fi
  rm -rf -- "$work"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

mkdir -p -- "$work/sock" "$work/pgdata"
export PGHOST="$work/sock" PGPORT=52793 PGUSER=postgres PGDATABASE=proof
export HOME="$work/home" XDG_CACHE_HOME="$work/cache"
mkdir -p -- "$HOME" "$XDG_CACHE_HOME"

if [[ "$restic_pair" == 1 ]]; then
  cp -- "$db_archive" "$work/database.dump"
  cp -- "$media_archive" "$work/media.dump"
else
  decrypt "$db_archive" "$work/database.dump"
  if [[ -n "$media_archive" ]]; then decrypt "$media_archive" "$work/media.dump"; fi
fi
if [[ -n "$pair" ]]; then
  # Match the exact two-line manifest written by backup-production.sh.
  # Never interpret user-supplied filenames from a checksum file.
  {
    printf '%s  postgresql.dump\n' "$(sha256sum < "$work/database.dump" | cut -d' ' -f1)"
    printf '%s  media-blobs.dump\n' "$(sha256sum < "$work/media.dump" | cut -d' ' -f1)"
  } > "$work/verified.sha256"
  if [[ "$restic_pair" == 1 ]]; then
    cmp -s "$pair" "$work/verified.sha256" || { echo "Paire Restic incohérente." >&2; exit 1; }
  else
    cmp -s "$pair" "$work/verified.sha256" || { echo "Paire de sauvegarde incohérente : les archives ne viennent pas de la même sauvegarde." >&2; exit 1; }
  fi
fi
"$pg_bin/pg_restore" --list < "$work/database.dump" > "$work/database.toc" ||
  { echo "Archive PostgreSQL illisible." >&2; exit 1; }
grep -Eq ' TABLE DATA public media_blobs ' "$work/database.toc" &&
  { echo "L'archive principale contient les octets de la médiathèque." >&2; exit 1; }

"$pg_bin/initdb" -D "$work/pgdata" -U postgres --auth-local=trust --auth-host=reject >/dev/null
"$pg_bin/pg_ctl" -D "$work/pgdata" \
  -o "-c listen_addresses='' -c unix_socket_directories=$PGHOST -p $PGPORT" \
  -l "$work/postgres.log" -w start >/dev/null || { echo "PostgreSQL indisponible." >&2; exit 1; }
"$pg_bin/createdb" proof

restore_section() {
  "$pg_bin/pg_restore" --exit-on-error --no-owner --no-privileges --dbname=proof \
    --section="$1" "$2" 2>"$work/restore.log" ||
    { echo "Restauration de la section $1 échouée." >&2; exit 1; }
}
restore_section pre-data "$work/database.dump"
restore_section data "$work/database.dump"
if [[ -n "$media_archive" ]]; then
  "$pg_bin/pg_restore" --list < "$work/media.dump" > "$work/media.toc"
  # Only media rows belong in this second dump.
  awk '!/^;/ && NF { if ($0 !~ / TABLE DATA public media_blobs /) exit 1; n++ }
    END { if (n != 1) exit 1 }' "$work/media.toc" ||
    { echo "Contenu de la médiathèque inattendu." >&2; exit 1; }
  restore_section data "$work/media.dump"
fi
restore_section post-data "$work/database.dump"

sql() { "$pg_bin/psql" -XAt -v ON_ERROR_STOP=1 -d proof -c "$1"; }

migrations="$(sql 'SELECT count(*) FROM drizzle.__drizzle_migrations;')"
[[ "$migrations" =~ ^[0-9]+$ && "$migrations" -gt 0 ]] || { echo "Registre de migrations absent ou vide." >&2; exit 1; }
if [[ -n "${EXPECTED_MIGRATIONS:-}" ]]; then
  [[ "$migrations" == "$EXPECTED_MIGRATIONS" ]] ||
    { echo "Migrations restaurées ($migrations) différentes de l'attendu ($EXPECTED_MIGRATIONS)." >&2; exit 1; }
fi
echo "PASS: registre de migrations restauré ($migrations entrées)."

for table in users products media_blobs production_backup_control production_backup_activity production_release_control production_release_decisions quote_mail_queue; do
  present="$(sql "SELECT to_regclass('public.$table') IS NOT NULL;")"
  [[ "$present" == t ]] || { echo "Table attendue absente après restauration : $table" >&2; exit 1; }
done
echo "PASS: tables clés présentes."

blobs="$(sql 'SELECT count(*) FROM public.media_blobs;')"
bytes="$(sql "SELECT COALESCE(sum(octet_length(decode(data_base64,'base64'))),0) FROM public.media_blobs;")"
[[ "$blobs" =~ ^[0-9]+$ && "$bytes" =~ ^[0-9]+$ ]] || { echo "Lecture de media_blobs impossible." >&2; exit 1; }
if [[ -n "$media_archive" ]]; then
  [[ "$blobs" -gt 0 ]] || { echo "Médiathèque vide après restauration de l'archive médias." >&2; exit 1; }
  echo "PASS: médiathèque restaurée ($blobs objets, $bytes octets)."
else
  [[ "$blobs" -eq 0 && "$bytes" -eq 0 ]] ||
    { echo "Médiathèque présente sans archive médias : preuve partielle refusée." >&2; exit 1; }
  echo "PARTIEL: archive médias absente, médiathèque non restaurée."
fi

if [[ "$blobs" -gt 0 ]]; then
  [[ "$(sql "SELECT NOT EXISTS(SELECT 1 FROM public.media_blobs WHERE data_base64 IS NULL OR octet_length(decode(data_base64,'base64')) = 0);")" == t ]] ||
    { echo "Objet vide dans la médiathèque." >&2; exit 1; }
  sample="$(sql "SELECT octet_length(decode(data_base64,'base64')) FROM public.media_blobs ORDER BY media_id LIMIT 1;")"
  [[ "$sample" =~ ^[0-9]+$ && "$sample" -gt 0 ]] || { echo "Échantillon de pièce jointe vide." >&2; exit 1; }
  echo "PASS: échantillon de pièce jointe lisible ($sample octets)."
fi

if [[ "$(sql "SELECT to_regclass('public.order_documents') IS NOT NULL;")" == t ]]; then
  [[ "$(sql 'SELECT NOT EXISTS(SELECT 1 FROM public.order_documents WHERE octet_length(private_jpeg)=0);')" == t ]] ||
    { echo "Photo de livraison vide." >&2; exit 1; }
  photos="$(sql 'SELECT count(*) FROM public.order_documents WHERE private_jpeg IS NOT NULL;')"
  echo "PASS: photos d'expédition privées restaurées ($photos pièces)."
fi

mails="$(sql 'SELECT count(*) FROM public.quote_mail_queue;')"
pending="$(sql 'SELECT count(*) FROM public.quote_mail_queue WHERE completed_at IS NULL;')"
[[ "$mails" =~ ^[0-9]+$ && "$pending" =~ ^[0-9]+$ && "$pending" -le "$mails" ]] ||
  { echo "File des devis incohérente." >&2; exit 1; }
echo "PASS: file des devis restaurée ($mails tâches, $pending en attente)."

if [[ -n "$media_archive" ]]; then
  echo "PREUVE_RESTAURATION_OK"
else
  echo "BASE_SEULE_OK"
fi
