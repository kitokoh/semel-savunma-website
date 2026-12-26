#!/usr/bin/env bash
# Envoie la paire signée au groupe de testeurs Firebase App Distribution.
#
# Canal de test séparé : ce script ne touche ni au VDS, ni aux liens
# latest*.apk, ni aux manifestes publics /mobile-updates/v1/*.json.
# Les builds Firebase expirent après 150 jours ; l'archive longue durée reste
# la GitHub Release.
set -euo pipefail
umask 077

tag="${RELEASE_TAG:-}"
[[ "$tag" =~ ^v[0-9]{4}\.[0-9]{2}\.[0-9]{2}-[1-9][0-9]*$ ]] || {
  echo "Refusing an invalid release tag." >&2
  exit 1
}
test -s mobile-artifact/semel-stock-test.apk
test -s mobile-artifact/semel-client-test.apk
for name in FIREBASE_SERVICE_ACCOUNT_JSON FIREBASE_APP_ID_STOCK FIREBASE_APP_ID_CLIENT FIREBASE_TESTER_GROUPS; do
  test -n "${!name:-}" || { echo "Missing Firebase test configuration: $name" >&2; exit 1; }
done

tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
printf '%s' "$FIREBASE_SERVICE_ACCOUNT_JSON" | base64 --decode > "$tmp/service-account.json"
chmod 600 "$tmp/service-account.json"
export GOOGLE_APPLICATION_CREDENTIALS="$tmp/service-account.json"

distribute() {
  local app_id="$1" apk="$2" label="$3"
  npx --yes firebase-tools@13 appdistribution:distribute "$apk" \
    --app "$app_id" \
    --groups "$FIREBASE_TESTER_GROUPS" \
    --release-notes "Semel $label $tag — canal de test interne" \
    --project "$(node -e 'const c=require(process.argv[1]);process.stdout.write(c.project_id||"")' "$tmp/service-account.json")"
}

distribute "$FIREBASE_APP_ID_STOCK" mobile-artifact/semel-stock-test.apk "Stock"
distribute "$FIREBASE_APP_ID_CLIENT" mobile-artifact/semel-client-test.apk "Client"

echo "Sent the signed Stock and Client pair to the Firebase test group for $tag. No production deployment was requested or performed."
