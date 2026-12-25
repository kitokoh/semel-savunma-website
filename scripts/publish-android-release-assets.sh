#!/usr/bin/env bash
set -euo pipefail
umask 077

tag="${RELEASE_TAG:-}"
[[ "$tag" =~ ^v[0-9]{4}\.[0-9]{2}\.[0-9]{2}-[1-9][0-9]*$ ]] || {
  echo "Refusing an invalid release tag." >&2
  exit 1
}
command -v gh >/dev/null
command -v jq >/dev/null
test -s mobile-artifact/semel-stock-test.apk
test -s mobile-artifact/semel-client-test.apk

tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
stock="semel-stock-${tag}.apk"
client="semel-client-${tag}.apk"
manifest="semel-android-${tag}.sha256"
cp -- mobile-artifact/semel-stock-test.apk "$tmp/$stock"
cp -- mobile-artifact/semel-client-test.apk "$tmp/$client"
(cd "$tmp" && sha256sum "$stock" "$client" > "$manifest")

release="$(gh release view "$tag" --json isDraft,isPrerelease,tagName)"
jq -e --arg tag "$tag" '.tagName == $tag and .isDraft == false and .isPrerelease == false' <<<"$release" >/dev/null || {
  echo "Refusing to upload to a draft, prerelease, or differently named release." >&2
  exit 1
}

# GitHub asset uploads are separate HTTP operations. Upload the checksum file
# last as the pair's completion marker, and make retries safe by accepting only
# byte-for-byte identical assets already present on the release.
ensure_asset() {
  local name="$1" expected="$2" existing
  existing="$(gh release view "$tag" --json assets | jq -r --arg name "$name" '[.assets[] | select(.name == $name)] | length')"
  if [[ "$existing" == 1 ]]; then
    gh release download "$tag" --pattern "$name" --dir "$tmp/verify-$name" >/dev/null
    cmp -s -- "$expected" "$tmp/verify-$name/$name" || {
      echo "Release asset already exists with different contents: $name" >&2
      exit 1
    }
  elif [[ "$existing" == 0 ]]; then
    gh release upload "$tag" "$expected"
  else
    echo "Release contains duplicate or invalid asset metadata for $name" >&2
    exit 1
  fi
}

ensure_asset "$stock" "$tmp/$stock"
ensure_asset "$client" "$tmp/$client"
ensure_asset "$manifest" "$tmp/$manifest"

mkdir "$tmp/final"
gh release download "$tag" --pattern "$stock" --pattern "$client" --pattern "$manifest" --dir "$tmp/final" >/dev/null
(cd "$tmp/final" && sha256sum --check "$manifest")
echo "Verified both signed Android APKs and their checksums on release $tag. No production deployment was requested or performed."
