#!/usr/bin/env bash
set +x
set -euo pipefail
umask 077
mode="$1"
[[ "$mode" == verify || "$mode" == sign || "$mode" == candidate ]]
[[ "$GITHUB_RUN_NUMBER" =~ ^[1-9][0-9]*$ ]]
tools="$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"
test -x "$tools/apksigner"
test -x "$tools/aapt2"
keys="$(mktemp -d)"
trap 'rm -f -- "$keys/stock.p12" "$keys/client.p12"; rmdir "$keys"' EXIT
for app in stock client; do
  apk="semel-$app-test.apk"
  case "$app" in
    stock)
      package=com.semelsavunma.semel_stock
      pin=b294fb8c951b1ceb8117432c91a6739a0b67b5eb6afdc553174098bcfad3ca51
      ;;
    client)
      package=com.semelsavunma.client
      pin=c9c71cd741616d5f2e8e6b7263e98cb5ba87d51c38131bd4818fe0885a72df35
      ;;
  esac
  if [[ "$mode" == sign ]]; then
    [[ "$GITHUB_REF" =~ ^refs/tags/v[0-9]{4}\.[0-9]{2}\.[0-9]{2}-[1-9][0-9]*$ ]]
    store="ANDROID_${app^^}_KEYSTORE"
    password="ANDROID_${app^^}_PASSWORD"
    printf '%s' "${!store}" | base64 -d > "$keys/$app.p12"
    "$tools/apksigner" sign --ks "$keys/$app.p12" --ks-type PKCS12 \
      --ks-key-alias "semel-$app" --ks-pass "env:$password" --key-pass "env:$password" \
      --v4-signing-enabled false --out "mobile-artifact/$apk" "candidate/$apk"
  fi
  target="mobile-artifact/$apk"
  if [[ "$mode" == candidate ]]; then target="candidate/$apk"; fi
  unzip -tq "$target" >/dev/null
  identity="$("$tools/aapt2" dump badging "$target" | sed -n '1p')"
  [[ "$identity" == "package: name='$package' versionCode='$GITHUB_RUN_NUMBER' "* ]]
  signer="$("$tools/apksigner" verify --print-certs "$target")"
  if [[ "$mode" != candidate ]]; then
    # Build Tools 37 labels the signer by signature scheme (e.g. V3.0 Signer:).
    # Keep exactly one certificate and compare the entire pinned digest.
    mapfile -t certs < <(grep -F 'certificate SHA-256 digest:' <<< "$signer")
    [[ ${#certs[@]} == 1 ]] || { echo "Expected one $app certificate" >&2; exit 1; }
    case "${certs[0]}" in
      "Signer #1 certificate SHA-256 digest: $pin" | \
      "V2 Signer: certificate SHA-256 digest: $pin" | \
      "V3.0 Signer: certificate SHA-256 digest: $pin" | \
      "V3.1 Signer: certificate SHA-256 digest: $pin") ;;
      *) echo "Unrecognized or mismatched $app certificate" >&2; exit 1 ;;
    esac
  fi
  printf 'Verified Android %s (%s), build %s\n' "$app" "$mode" "$GITHUB_RUN_NUMBER"
done
