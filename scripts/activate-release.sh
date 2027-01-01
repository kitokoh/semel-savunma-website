#!/usr/bin/env bash
# Executed from the verified release archive. Never source a deployment from
# stdin: Docker Compose can consume subsequent commands from a shell pipe.
set -euo pipefail
exec </dev/null
release_sha="$1"
apk_changed="$2"
release_tag="$3"
apk_retained="$4"
[[ "$release_sha" =~ ^[0-9a-f]{40}$ ]]
[[ "$release_tag" =~ ^[A-Za-z0-9][A-Za-z0-9._+-]{0,127}$ ]]
if [[ "$apk_changed" == "false" ]]; then
  [[ "$apk_retained" =~ ^[0-9a-f]{40}$ ]]
  active="$(python3 "/opt/semel/releases/$release_sha/scripts/check-retained-apks.py" /opt/semel/downloads/mobile)"
  [[ "$active" == "$apk_retained" ]] || { echo "The verified APK pair changed before activation." >&2; exit 1; }
else
  [[ "$apk_changed" == "true" ]]
fi
cd "/opt/semel/releases/$release_sha"
android_source="$apk_retained"
if [[ "$apk_changed" == "true" ]]; then android_source="$release_sha"; fi
[[ "$PWD" == "$(pwd -P)" ]]
compose=(docker compose --project-name semel --env-file /opt/semel/.env -f docker-compose.production.yml)
export APP_VERSION="$release_tag" COMMIT_SHA="$release_sha"
docker image inspect semel-app:latest semel-migrate:latest >/dev/null
python3 -B scripts/prepare-webmail-team-caddy-route.py "$PWD/Caddyfile.production"
python3 -B scripts/android_manifests.py prepare "$android_source" "$apk_changed"
verify_ledger() {
  "${compose[@]}" exec -T db sh -lc 'psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT created_at, hash FROM drizzle.__drizzle_migrations ORDER BY id"' |
    python3 -B scripts/verify-production-ledger.py "$1"
}

"${compose[@]}" up -d --wait db
verify_ledger before
# Cover the short activation window only, after building and checking the
# release. Respect manual maintenance and never clear a newer admin decision.
release_dir="$PWD"
maintenance_sql() (
  cd "$release_dir"
  "${compose[@]}" exec -T db sh -lc 'PGOPTIONS="-c lock_timeout=5s -c statement_timeout=15s" psql -X -qAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1"' -- "$1"
)
maintenance_owner="$(maintenance_sql "
  WITH acquired AS (
    UPDATE production_release_control
       SET maintenance = true, maintenance_until = now() + interval '2 hours',
           maintenance_message = NULL, updated_by = NULL, updated_at = clock_timestamp()
     WHERE id = 1 AND (NOT maintenance OR maintenance_until <= now())
    RETURNING (extract(epoch FROM updated_at) * 1000000)::bigint AS stamp
  )
  SELECT stamp::text FROM acquired
  UNION ALL
  SELECT 'manual' FROM production_release_control
    WHERE id = 1 AND maintenance AND (maintenance_until IS NULL OR maintenance_until > now() + interval '2 hours')
    AND NOT EXISTS (SELECT FROM acquired)")"
[[ "$maintenance_owner" == manual || "$maintenance_owner" =~ ^[0-9]{15,18}$ ]] || {
  echo "Maintenance unavailable or expiring during the update. Activation stopped." >&2
  exit 1
}
resume_writes() {
  if [[ "$maintenance_owner" != manual ]]; then
    maintenance_sql "
      UPDATE production_release_control
         SET maintenance = false, maintenance_until = NULL, updated_at = clock_timestamp()
       WHERE id = 1 AND maintenance AND updated_by IS NULL
         AND (extract(epoch FROM updated_at) * 1000000)::bigint = $maintenance_owner"
  fi
}
revert_links=false
can_resume=true
on_activation_exit() {
  local status=$?
  trap - EXIT
  if [[ "$revert_links" == true ]]; then restore_apks || status=1; fi
  if [[ "$can_resume" == true ]]; then
    resume_writes || status=1
  else
    echo "Activation not verified. Check database and app before clearing maintenance." >&2
  fi
  exit "$status"
}
trap on_activation_exit EXIT
# Application instances cache this flag for up to five seconds.
sleep 6
mkdir -p /opt/semel/backups
backup="/opt/semel/backups/predeploy-${release_sha}-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
(
  umask 077
  tmp="$(mktemp "$backup.part.XXXXXX")"
  trap 'rm -f -- "$tmp"' EXIT
  "${compose[@]}" exec -T db sh -lc 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$tmp"
  # Decompress to EOF, validating both the gzip checksum and non-empty SQL.
  gzip -dc "$tmp" | awk 'NF {found=1} END {exit !found}'
  # Two attempts can finish within the same UTC second. Keep both snapshots
  # without overwriting a verified dump or exposing a partial archive.
  ln "$tmp" "${backup%.sql.gz}-${tmp##*.}.sql.gz"
)
echo "Pre-deployment SQL backup verified."
[[ "$(maintenance_sql "SELECT 1 FROM production_release_control WHERE id = 1 AND maintenance AND
  (maintenance_until IS NULL OR maintenance_until > now() + interval '90 minutes')")" == 1 ]]
# Once migrations begin, a failure requires verification. Automatic maintenance
# expires even after a killed runner, while manual maintenance is untouched.
can_resume=false
"${compose[@]}" --profile tools run -T --rm migrate
verify_ledger after

mkdir -p /opt/semel/downloads/mobile/releases
# The app runs as an unprivileged user and only needs to traverse
# these directories to resolve the two fixed APK symlinks. Do not
# grant directory listing access to other local users on the VDS.
chmod 711 /opt/semel/downloads/mobile /opt/semel/downloads/mobile/releases
if [[ "$apk_changed" == "true" ]]; then
  stock="/opt/semel/downloads/mobile/releases/$release_sha.apk"
  client="/opt/semel/downloads/mobile/releases/$release_sha-client.apk"
  test -s "$stock"
  test -s "$client"
  chmod 644 "$stock" "$client"
  python3 -c 'import sys,zipfile; [zipfile.ZipFile(p).testzip() is None or sys.exit(1) for p in sys.argv[1:]]' "$stock" "$client"
  cd /opt/semel/downloads/mobile
  old_stock="$(readlink latest.apk 2>/dev/null || true)"
  old_client="$(readlink latest-client.apk 2>/dev/null || true)"
  restore_apks() {
    cd /opt/semel/downloads/mobile || return 1
    if [[ -n "$old_stock" ]]; then ln -sfn "$old_stock" latest.apk.restore && mv -Tf latest.apk.restore latest.apk; else rm -f latest.apk; fi
    if [[ -n "$old_client" ]]; then ln -sfn "$old_client" latest-client.apk.restore && mv -Tf latest-client.apk.restore latest-client.apk; else rm -f latest-client.apk; fi
  }
  revert_links=true
  ln -sfn "releases/$release_sha.apk" latest.apk.next
  mv -Tf latest.apk.next latest.apk
  ln -sfn "releases/$release_sha-client.apk" latest-client.apk.next
  mv -Tf latest-client.apk.next latest-client.apk
else
  test -s /opt/semel/downloads/mobile/latest.apk
  test -s /opt/semel/downloads/mobile/latest-client.apk
fi
cd "/opt/semel/releases/$release_sha"
bash scripts/rollout.sh "$release_sha"
# Once traffic has switched, never roll APK links back behind the new manifests.
revert_links=false
[[ "$(readlink -f /opt/semel/current)" == "$PWD" ]]
# Check as the actual application user, not as root on the host.
# This catches missing APKs and host/container permission drift.
"${compose[@]}" exec -T app sh -lc '
  set -eu
  for apk in /opt/semel/downloads/mobile/latest.apk /opt/semel/downloads/mobile/latest-client.apk; do
    test -r "$apk" && test -s "$apk" || { echo "APK missing or unreadable by app: $apk" >&2; exit 1; }
    echo "Readable APK: $apk -> $(readlink -f "$apk")"
  done
'
curl -fsS --max-time 10 http://127.0.0.1:3000/api/health |
  jq -e --arg sha "$release_sha" --arg tag "$release_tag" \
    '.ok == true and .db.status == "ok" and .db.applied == .db.expected and .version.commit == $sha and .version.app == $tag' >/dev/null
python3 scripts/persist-production-release.py "$release_tag" "$release_sha"
trap - EXIT
resume_writes
# GitHub may mask a raw commit SHA in job logs when it matches a configured
# secret. Emit the receipt as strict base64 so downstream retention checks can
# still verify it without weakening their fail-closed behavior.
receipt="SEMEL_ACTIVATED=$release_sha"
printf 'SEMEL_ACTIVATED_B64='
printf '%s' "$receipt" | base64 | tr -d '\n'
printf '\n'
