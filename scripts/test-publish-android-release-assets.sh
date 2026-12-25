#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/assets" "$tmp/mobile-artifact"
cp "$root/scripts/publish-android-release-assets.sh" "$tmp/publish.sh"
printf 'stock signed bytes\n' > "$tmp/mobile-artifact/semel-stock-test.apk"
printf 'client signed bytes\n' > "$tmp/mobile-artifact/semel-client-test.apk"

cat > "$tmp/bin/jq" <<'MOCK'
#!/usr/bin/env python3
import json
import sys

args = sys.argv[1:]
payload = sys.stdin.read()
if args[:1] == ["-cn"]:
    name = args[args.index("--arg") + 2]
    print(json.dumps({"name": name}, separators=(",", ":")))
elif args[:1] == ["-e"]:
    tag = args[args.index("--arg") + 2]
    value = json.loads(payload)
    sys.exit(0 if value.get("tagName") == tag and not value.get("isDraft") and not value.get("isPrerelease") else 1)
elif args[:1] == ["-r"]:
    name = args[args.index("--arg") + 2]
    print(sum(1 for item in json.loads(payload).get("assets", []) if item.get("name") == name))
else:
    sys.exit(2)
MOCK
chmod +x "$tmp/bin/jq"

cat > "$tmp/bin/gh" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1" == release ]]
command="$2"
tag="$3"
shift 3
if [[ "$command" == view && "${1:-}" == --json ]]; then
  fields="$2"
  if [[ "$fields" == isDraft,isPrerelease,tagName ]]; then
    printf '{"isDraft":false,"isPrerelease":false,"tagName":"%s"}\n' "$tag"
    exit 0
  fi
  printf '{"assets":['
  first=true
  for file in "$ASSET_DIR"/*; do
    [[ -f "$file" ]] || continue
    $first || printf ','
    first=false
    jq -cn --arg name "$(basename "$file")" '{name:$name}'
  done
  printf ']}\n'
  exit 0
fi
if [[ "$command" == download ]]; then
  patterns=()
  directory=""
  while (($#)); do
    case "$1" in
      --pattern) patterns+=("$2"); shift 2 ;;
      --dir) directory="$2"; shift 2 ;;
      *) exit 2 ;;
    esac
  done
  mkdir -p "$directory"
  for pattern in "${patterns[@]}"; do cp "$ASSET_DIR/$pattern" "$directory/$pattern"; done
  exit 0
fi
if [[ "$command" == upload ]]; then
  for file in "$@"; do
    name="$(basename "$file")"
    [[ ! -e "$ASSET_DIR/$name" ]] || exit 3
    cp "$file" "$ASSET_DIR/$name"
  done
  exit 0
fi
exit 2
MOCK
chmod +x "$tmp/bin/gh"

run_publish() {
  (cd "$tmp" && PATH="$tmp/bin:$PATH" ASSET_DIR="$tmp/assets" RELEASE_TAG=v2026.12.25-9 bash ./publish.sh)
}
run_publish
test "$(find "$tmp/assets" -maxdepth 1 -type f | wc -l)" -eq 3
run_publish
printf 'different bytes\n' > "$tmp/mobile-artifact/semel-stock-test.apk"
if run_publish >/dev/null 2>&1; then
  echo 'A mismatched existing asset was accepted.' >&2
  exit 1
fi
echo 'PASS: APK assets upload as a retry-safe, checksum-marked pair; mismatched re-uploads stop.'
