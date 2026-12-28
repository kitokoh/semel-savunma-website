#!/usr/bin/env bash
# Vérifie que le script Firebase refuse un tag invalide, une paire absente ou
# une configuration manquante, sans jamais appeler le réseau.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp/mobile-artifact"
cp "$root/scripts/publish-firebase-testers.sh" "$tmp/publish.sh"
printf 'stock signed bytes\n' > "$tmp/mobile-artifact/semel-stock-test.apk"
printf 'client signed bytes\n' > "$tmp/mobile-artifact/semel-client-test.apk"

fail() { echo "FAIL: $1" >&2; exit 1; }

# Tag invalide
if RELEASE_TAG="main" bash "$tmp/publish.sh" >/dev/null 2>&1; then
  fail "accepted an invalid release tag"
fi

# Configuration manquante
if RELEASE_TAG="v2026.12.26-1" bash "$tmp/publish.sh" >/dev/null 2>&1; then
  fail "accepted a missing Firebase configuration"
fi

# Paire absente
rm "$tmp/mobile-artifact/semel-client-test.apk"
if RELEASE_TAG="v2026.12.26-1" \
   FIREBASE_SERVICE_ACCOUNT_JSON="e30=" \
   FIREBASE_APP_ID_STOCK="1:1:android:1" \
   FIREBASE_APP_ID_CLIENT="1:1:android:2" \
   FIREBASE_TESTER_GROUPS="semel-interne" \
   bash "$tmp/publish.sh" >/dev/null 2>&1; then
  fail "accepted a missing signed APK"
fi

echo "publish-firebase-testers.sh: all checks passed"
