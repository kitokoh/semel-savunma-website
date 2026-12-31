#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

release="$(realpath -e /opt/semel/current)"
[[ "$release" =~ ^/opt/semel/releases/[a-f0-9]{40}$ ]]
compose=(docker compose --project-name semel --env-file /opt/semel/.env -f "$release/docker-compose.production.yml")
sql() {
  "${compose[@]}" exec -T db sh -ec 'exec psql -X -qAt -v ON_ERROR_STOP=1 --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" -c "$1"' sh "$1"
}

run_id="$(sql "INSERT INTO production_backup_activity (status) VALUES ('running') RETURNING id;")"
[[ "$run_id" =~ ^[0-9a-f-]{36}$ ]]
result=failed
reason=setup
work=
snap_pid=
exec 3>&2
cleanup() {
  local code=$?
  trap - EXIT
  if [[ -n "$snap_pid" ]]; then
    kill "$snap_pid" 2>/dev/null || true
    wait "$snap_pid" 2>/dev/null || true
  fi
  if [[ "$reason" == setup ]]; then
    sql 'UPDATE production_backup_control SET ready = false, checked_at = now() WHERE id = 1;' >/dev/null || code=1
  fi
  if [[ -n "$reason" ]]; then
    sql "UPDATE production_backup_activity SET status = '$result', reason = '$reason', finished_at = now() WHERE id = '$run_id';" >/dev/null || code=1
  else
    sql "UPDATE production_backup_activity SET status = '$result', reason = NULL, finished_at = now() WHERE id = '$run_id';" >/dev/null || code=1
  fi
  if [[ -n "$work" ]]; then
    if [[ -s "$work/private.log" ]]; then
      mv -Tf -- "$work/private.log" /opt/semel/backup/last-run.log || code=1
    fi
    rm -rf -- "$work" || code=1
  fi
  if (( code != 0 )); then printf 'Sauvegarde non terminée : %s.\n' "${reason:-reporting}" >&3; fi
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

config=/opt/semel/backup/config.sh
[[ -f "$config" && ! -L "$config" && -O "$config" ]]
[[ "$(stat -c '%a' "$config")" =~ ^(400|600)$ ]]
# shellcheck source=/dev/null
source "$config"
set +x
[[ "${B2_CAPS_CONFIRMED:-0}" == 1 ]] || { echo "Les plafonds B2 doivent être vérifiés." >&2; exit 1; }
export RCLONE_CONFIG=/opt/semel/backup/rclone.conf
[[ -f "$RCLONE_CONFIG" && ! -L "$RCLONE_CONFIG" && -O "$RCLONE_CONFIG" ]]
[[ "$(stat -c '%a' "$RCLONE_CONFIG")" =~ ^(400|600)$ ]]
export RESTIC_PASSWORD_FILE=/opt/semel/backup/restic-password
[[ -s "$RESTIC_PASSWORD_FILE" && ! -L "$RESTIC_PASSWORD_FILE" && -O "$RESTIC_PASSWORD_FILE" ]]
[[ "$(stat -c '%a' "$RESTIC_PASSWORD_FILE")" =~ ^(400|600)$ ]]
unset RESTIC_PASSWORD RESTIC_PASSWORD_COMMAND RESTIC_REPOSITORY RESTIC_REPOSITORY_FILE
: "${B2_BACKUP_BUCKET:?Configure the private B2 bucket}"
R2_BACKUP_BUCKET="${R2_BACKUP_BUCKET:-}"
MEDIA_SOURCE="${MEDIA_SOURCE:-}"
MAX_B2_BYTES="${MAX_B2_BYTES:-8500000000}"
[[ "$MAX_B2_BYTES" =~ ^[1-9][0-9]{0,9}$ && "$MAX_B2_BYTES" -le 9000000000 ]]
providers=("semel-b2:$B2_BACKUP_BUCKET")
if [[ -n "$R2_BACKUP_BUCKET" ]]; then providers+=("semel-r2:$R2_BACKUP_BUCKET"); fi
for provider in "${providers[@]}"; do
  bucket="${provider#*:}"
  [[ "$bucket" =~ ^[A-Za-z0-9][A-Za-z0-9-]{1,61}[A-Za-z0-9]$ ]]
  [[ "$MEDIA_SOURCE" != "semel-source:$bucket" && "$MEDIA_SOURCE" != "semel-source:$bucket/"* ]]
done
[[ -z "$MEDIA_SOURCE" || ( "$MEDIA_SOURCE" == semel-source:* && "$MEDIA_SOURCE" != semel-source: ) ]]
# The independent runner and both checks travel together; legacy/manual
# invocations still require both verifiers in the application release.
helpers="$release/scripts"
if [[ -L /opt/semel/backup/active ]]; then
  helpers="$(realpath -e /opt/semel/backup/active)"
  [[ "$helpers" =~ ^/opt/semel/backup/kit\.[a-zA-Z0-9]{8}$ && -O "$helpers" ]]
fi
verifier="$helpers/check-backup-freshness.py"
[[ -f "$verifier" && ! -L "$verifier" ]]
private_check="$helpers/check-b2-private.py"
[[ -f "$private_check" && ! -L "$private_check" ]]
for program in docker flock python3 rclone restic; do
  command -v "$program" >/dev/null
done
exec 9>/opt/semel/backup/backup.lock
flock -n 9 || { reason=run_failed; echo "Une sauvegarde est déjà en cours." >&2; exit 1; }


# Preflight leaves the control off by default even when storage is reachable.
# All provider messages are private on the VDS, not in a public Actions log.
work="$(mktemp -d /opt/semel/backup/run.XXXXXXXX)"
exec 2>"$work/private.log"
if [[ -L /opt/semel/backup/active ]]; then
  python3 -I "$private_check" "$B2_BACKUP_BUCKET" --restic-config "$work/transport.conf"
  export RCLONE_CONFIG="$work/transport.conf"
  providers[0]="semel-recovery:$B2_BACKUP_BUCKET"
else
  python3 -I "$private_check" "$B2_BACKUP_BUCKET"
fi
datasets=(database media)
for provider in "${providers[@]}"; do
  for dataset in "${datasets[@]}"; do
    restic -r "rclone:$provider/$dataset" cat config >/dev/null
  done
done
sql 'UPDATE production_backup_control SET ready = true, checked_at = now() WHERE id = 1;' >/dev/null
if [[ "$(sql 'SELECT enabled FROM production_backup_control WHERE id = 1;')" != t ]]; then
  result=skipped
  reason=paused
  printf 'Connexion vérifiée, sauvegarde en pause dans Administration.\n'
  exit 0
fi
reason=run_failed
mkdir -- "$work/database" "$work/media"
printf 'Export de PostgreSQL et de la médiathèque au même instant.\n'

# Keep the transaction open until both pg_dump sessions have consumed the same snapshot.
coproc SNAP { "${compose[@]}" exec -T db sh -ec 'exec psql -X -qAt -v ON_ERROR_STOP=1 --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"'; }
snap_pid="$SNAP_PID"
exec {snap_in}>&"${SNAP[1]}" {snap_out}<&"${SNAP[0]}"
printf '%s\n' 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;' 'SELECT pg_export_snapshot();' 'SELECT EXISTS (SELECT 1 FROM public.files);' >&"$snap_in"
IFS= read -r -t 45 -u "$snap_out" snapshot
[[ "$snapshot" =~ ^[0-9A-Fa-f]+-[0-9A-Fa-f]+-[0-9]+$ ]]
IFS= read -r -t 45 -u "$snap_out" external_files
[[ "$external_files" == t || "$external_files" == f ]]
if [[ "$external_files" == t && -z "$MEDIA_SOURCE" ]]; then
  reason=external_media
  echo "Le registre contient des fichiers externes : configurez et vérifiez leur source." >&2
  exit 1
fi

dump() {
  "${compose[@]}" exec -T db sh -ec 'exec pg_dump --format=custom --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" "$@"' sh --snapshot="$snapshot" "$@"
}
dump --strict-names --exclude-table-data=public.media_blobs > "$work/database/postgresql.dump"
dump --strict-names --data-only --table=public.media_blobs > "$work/media/media-blobs.dump"
printf '%s\n' 'ROLLBACK;' '\q' >&"$snap_in"
exec {snap_in}>&- {snap_out}<&-
wait "$snap_pid"
snap_pid=
for file in "$work/database/postgresql.dump" "$work/media/media-blobs.dump"; do
  test -s "$file"
  "${compose[@]}" exec -T db pg_restore --list < "$file" > "$file.toc"
done
if grep -Eq ' TABLE DATA public media_blobs ' "$work/database/postgresql.dump.toc"; then
  echo "L'archive principale contient les octets de la médiathèque." >&2
  exit 1
fi
grep -Eq ' TABLE DATA public media_blobs ' "$work/media/media-blobs.dump.toc"
rm -- "$work/database/postgresql.dump.toc" "$work/media/media-blobs.dump.toc"

if [[ -n "$MEDIA_SOURCE" ]]; then
  printf 'Copie du stockage externe de production.\n'
  external_dir="$work/media/external"
  mkdir -- "$external_dir"
  rclone copy "$MEDIA_SOURCE" "$external_dir" --retries 3 --stats 0 --log-level ERROR
  if [[ "$external_files" == t && -z "$(find "$external_dir" -type f -print -quit)" ]]; then
    reason=external_media
    echo "Le stockage externe est vide alors que le registre référence des fichiers." >&2
    exit 1
  fi
  rclone check "$MEDIA_SOURCE" "$external_dir" --download --retries 2 --stats 0 --log-level ERROR
fi
[[ "$(realpath -e /opt/semel/current)" == "$release" ]] || { echo "La version active a changé pendant la copie." >&2; exit 1; }

# Include previous versions hidden by B2. Account-wide caps are still required.
# Allow room for a new full staging volume and for repository maintenance.
b2_used="$(rclone size "semel-b2:$B2_BACKUP_BUCKET" --b2-versions --json | python3 -c 'import json,sys; print(json.load(sys.stdin)["bytes"])')"
staged="$(du -sb -- "$work" | cut -f1)"
[[ "$b2_used" =~ ^[0-9]{1,12}$ && "$staged" =~ ^[0-9]{1,12}$ ]]
if (( b2_used + 2 * staged > MAX_B2_BYTES )); then
  reason=budget
  echo "Marge insuffisante sous le plafond de sauvegarde : aucun transfert lancé." >&2
  exit 1
fi

if [[ "$(sql 'SELECT enabled FROM production_backup_control WHERE id = 1;')" != t ]]; then
  result=skipped
  reason=paused
  printf 'Sauvegarde mise en pause avant le transfert.\n'
  exit 0
fi

run_tag="semel-$(date -u +%Y%m%dT%H%M%SZ)"
for provider in "${providers[@]}"; do
  for dataset in "${datasets[@]}"; do
    repo="rclone:$provider/$dataset"
    printf 'Sauvegarde %s / %s.\n' "${provider%%:*}" "$dataset"
    (cd "$work"; restic -r "$repo" backup --host semel-production --tag "$run_tag" --quiet -- "$dataset")
  done
done

# All configured repositories must report the *current* shared tag AND
# staging run before any retention operation. No snapshot contents are read.
verify_pairs() {
  local phase="$1" provider report
  for provider in "${providers[@]}"; do
    if report="$(python3 -B "$verifier" --database-repo "rclone:$provider/database" \
        --media-repo "rclone:$provider/media" --expected-tag "$run_tag" \
        --expected-run "${work##*/}")"; then
      printf 'Métadonnées %s / %s : %s\n' "$phase" "${provider%%:*}" "$report"
    else
      # The verifier prints only a fixed-format summary, never paths or credentials.
      printf 'Contrôle des métadonnées %s en échec / %s : %s\n' "$phase" "${provider%%:*}" "$report"
      return 1
    fi
  done
}
verify_pairs avant-retention
[[ "$(realpath -e /opt/semel/current)" == "$release" ]]
if [[ "$(sql 'SELECT enabled FROM production_backup_control WHERE id = 1;')" != t ]]; then
  # Preserve every copy if a pause was requested after transfers started.
  result=skipped
  reason=paused
  printf 'Sauvegarde en pause après transfert ; aucune purge.\n'
  exit 0
fi

# Never retire old snapshots if an upload or current pair verification failed.
for provider in "${providers[@]}"; do
  for dataset in "${datasets[@]}"; do
    restic -r "rclone:$provider/$dataset" forget --host semel-production --group-by host --keep-within 30d --keep-last 1 --prune --quiet
  done
done
# Re-read metadata after retention. This is not a restore or content-integrity proof.
verify_pairs apres-retention
# Keep evidence outside both repositories for a byte-for-byte restore test.
(
  cd "$work"
  sha256sum database/postgresql.dump media/media-blobs.dump | sed -E 's@  (database|media)/@  @' > pair.sha256
  printf '%s %s\n' "$run_tag" "${work##*/}" > pair
  mv -T pair.sha256 ../last-pair.sha256
  mv -T pair ../last-pair
)
result=success
reason=
printf 'Métadonnées des paires vérifiées après rétention ; restauration à vérifier séparément.\n'
