#!/usr/bin/env bash
# Run the exact remote function on fake paths with simulated command output.
set -euo pipefail
workflow=.github/workflows/backup-capacity-diagnostic.yml
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp"/{var/lib/docker,opt/semel/{backup,releases,downloads/mobile,backups},var/log}
tr -d '\r' < "$workflow" | sed -n '/^          storage_report() {/,/^          }$/p' |
  sed -e 's/^          //' -e "s|/var/|$tmp/var/|g" -e "s|/opt/|$tmp/opt/|g" > "$tmp/report.sh"
source "$tmp/report.sh"
docker() { printf '%s\n' "$tmp/var/lib/docker"; }
df() { printf 'size used avail\n10000 8500 1400\n'; }
stat() {
  case "${!#}" in
    */mobile) echo "${mobile_device:-2}" ;;
    */log) return 1 ;;
    *) echo 1 ;;
  esac
}
timeout() {
  case "${!#}" in
    */backup) printf '0\tprivate\n' ;;
    */backups) printf '50\tpartial\n'; return 124 ;;
    */releases) [[ "$3" == 12s ]] || return 1; printf '750\tprivate\n' ;;
    */mobile) printf '900\tprivate\n' ;;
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
logs=unknown
pairs=unknown' ]]
mobile_device=1
root="$tmp/opt/semel/downloads/mobile"
mkdir -p "$root/releases"
[[ "$(storage_report)" == *$'\npairs=unknown' ]]
for digit in {1..6}; do
  rev="$(printf '%040d' "$digit")"
  for suffix in '' '-client'; do
    apk="$root/releases/$rev$suffix.apk"
    printf 'test' > "$apk"
    touch -d "$((8-digit)) days ago" "$apk"
  done
done
stock="$(printf '%040d' 1)"
ln -s "releases/$stock.apk" "$root/latest.apk"
ln -s "releases/$stock-client.apk" "$root/latest-client.apk"
# Leave a recent third alternative. The three complete old pairs include
# the active pair, which must never contribute to the estimate.
touch "$root/releases/$(printf '%040d' 4).apk" "$root/releases/$(printf '%040d' 5).apk"
touch "$root/releases/$(printf '%040d' 6).apk"
printf 'not a pair' > "$root/releases/$(printf '%040d' 7).apk"
ln -s "$root/latest-client.apk" "$root/releases/$(printf '%040d' 7)-client.apk"
expected="$(find "$root/releases" -type f -name '*[23]*.apk' -printf '%b\n' | awk '{s+=$1} END{print s*512}')"
report="$(storage_report)"
[[ "$report" == *$'\npairs=6\nolder=2\nolder_bytes='"$expected" ]]
[[ "$report" != *"$stock"* && "$report" != *"$tmp"* && ${#report} -lt 318 ]]
ln -sfn "releases/$rev-client.apk" "$root/latest-client.apk"
[[ "$(storage_report)" == *$'\npairs=unknown' ]]
if ln -s "$tmp/var/log" "$tmp/redirect" 2>/dev/null && [[ -L "$tmp/redirect" ]]; then
  docker() { echo "$tmp/redirect"; }
  if storage_report >/dev/null; then exit 1; fi
fi
docker() { echo /unexpected; }
if storage_report >/dev/null; then exit 1; fi
echo 'Storage report fixture passed'
