#!/usr/bin/env bash
# Run the exact remote function on fake paths with simulated command output.
set -euo pipefail
workflow=.github/workflows/backup-capacity-diagnostic.yml
tmp="$(mktemp -d)"
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp"/{var/lib/docker,opt/semel/{backup,releases,downloads/mobile,backups},var/log}
tr -d '\r' < "$workflow" | sed -n '/^          storage_report() {/,/^          }$/p' |
  sed -e 's/^          //' -e "s|/var/|$tmp/var/|g" -e "s|/opt/|$tmp/opt/|g" -e "s|/proc/self/mountinfo|$tmp/mountinfo|g" > "$tmp/report.sh"
source "$tmp/report.sh"
docker() {
  case "${1:-}" in
    info) printf '%s\n' "$tmp/var/lib/docker" ;;
    system) printf '%s\n' 'Images|1.2GB (14%)' 'Containers|220MB (0%)' ;;
    *) return 1 ;;
  esac
}
df() { printf 'size used avail\n10000 8500 1400\n'; }
mounts() { printf '70 25 0:50 / %s rw - ext4 /dev/root rw\n' "$tmp"; }
mounts > "$tmp/mountinfo"
report="$(storage_report)"
# Format stable, sans nom de fichier ni de version.
[[ "$report" == 'format=storage-v3'$'\n'* ]]
[[ "$report" == *$'\nfree=1400'$'\n'* ]]
[[ "$report" == *$'\ndocker_df=Images|1.2GB 14;Containers|220MB 0;'$'\n'* ]]
[[ "$report" == *$'\nrelease_sizes='* ]]
[[ "$report" == *$'\nmounts=' ]]
[[ ${#report} -lt 300 ]]
# Un répertoire Docker non confirmé est refusé.
docker() { printf '%s\n' /unexpected; }
if storage_report >/dev/null; then exit 1; fi
# Un montage SEMEL est signalé sans exposer le chemin complet.
docker() {
  case "${1:-}" in
    info) printf '%s\n' "$tmp/var/lib/docker" ;;
    system) printf '%s\n' 'Images|1.2GB (14%)' ;;
  esac
}
mounts() { printf '71 25 0:51 / %s/opt/semel rw - bind /dev/root rw\n' "$tmp"; }
mounts > "$tmp/mountinfo"
report="$(storage_report)"
[[ "$report" == *$'\nmounts='*'/opt/semel;'* ]]
# The optional health report returns fixed categories only, not log fragments.
tr -d '\r' < "$workflow" |
  sed -n '/^          import os, re, stat, time$/,/^          print("maintenance="/p' |
  sed 's/^          //' > "$tmp/classify.py"
test -s "$tmp/classify.py"
(
  cd "$tmp"
  printf 'do-not-emit 401 unauthorized\ntransaction cap exceeded do-not-emit\n' > last-run.log
  printf 'private text\nSTEP refused_configuration_or_network\n' > maintenance.log
  report="$(python3 -I classify.py)"
  [[ "$report" =~ ^run=transactions\|[0-9]+$'\n'maintenance=network\|[0-9]+$ ]]
  printf 'download cap exceeded\nunable to open config\n' > last-run.log
  report="$(python3 -I classify.py)"
  [[ "$report" =~ ^run=download\|[0-9]+ ]]
  mv last-run.log confidential
  ln -s confidential last-run.log
  report="$(python3 -I classify.py)"
  [[ "$report" =~ ^run=missing$'\n'maintenance=network\|[0-9]+$ ]]
)
printf 'Storage report fixture passed\n'
