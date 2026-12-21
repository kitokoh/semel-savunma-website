#!/usr/bin/env bash
# Run the exact remote function on fake paths with simulated command output.
set -euo pipefail
workflow=.github/workflows/backup-capacity-diagnostic.yml
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp"/{var/lib/docker,opt/semel/{backup,releases,downloads/mobile,backups},var/log}
sed -n '/^          storage_report() {/,/^          }$/p' "$workflow" |
  sed -e "s|/var/|$tmp/var/|g" -e "s|/opt/|$tmp/opt/|g" > "$tmp/report.sh"
source "$tmp/report.sh"
docker() { printf '%s\n' "$tmp/var/lib/docker"; }
df() { printf 'size used avail\n10000 8500 1400\n'; }
stat() {
  case "${!#}" in
    */mobile) echo 2 ;;
    */log) return 1 ;;
    *) echo 1 ;;
  esac
}
timeout() {
  case "${!#}" in
    */backup) printf '0\tprivate\n' ;;
    */backups) printf '50\tpartial\n'; return 124 ;;
    */releases) printf '750\tprivate\n' ;;
    *) return 1 ;;
  esac
}
report="$(storage_report)"
[[ "$report" == 'format=storage-v1
total=10000
used=8500
free=1400
staging=0
releases=750
apk=separate
dumps=unknown
mail=unknown
logs=unknown' ]]
if ln -s "$tmp/var/log" "$tmp/redirect" 2>/dev/null && [[ -L "$tmp/redirect" ]]; then
  docker() { echo "$tmp/redirect"; }
  if storage_report >/dev/null; then exit 1; fi
fi
docker() { echo /unexpected; }
if storage_report >/dev/null; then exit 1; fi
echo 'Storage report fixture passed'
