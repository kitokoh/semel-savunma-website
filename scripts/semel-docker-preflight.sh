#!/usr/bin/env bash
# Checks only the approved local Docker data mount on the deployment host.
# Protocol stdout is a fixed label. Never forward the host/credential/errors
# or underlying disk usage to public workflow logs.
set +x
set -euo pipefail

unavailable() { printf '%s\n' SEMEL_PREFLIGHT_UNAVAILABLE; }

if [[ $# == 1 && $1 == probe ]]; then
  arch="$(uname -m 2>/dev/null)" || { unavailable; exit 0; }
  [[ "$arch" =~ ^[A-Za-z0-9_]{1,32}$ ]] || { unavailable; exit 0; }
  if [[ "$arch" != x86_64 ]]; then
    printf '%s\n' SEMEL_PREFLIGHT_WRONG_ARCH
    exit 0
  fi
  # Refuse to silently check the runner, a different Docker context, or
  # another mount. Change the expected data root only after a separate review.
  root="$(timeout 10s docker --host unix:///var/run/docker.sock info --format '{{.DockerRootDir}}' 2>/dev/null)" ||
    { unavailable; exit 0; }
  [[ "$root" == /var/lib/docker ]] || { unavailable; exit 0; }
  sample="$(timeout 10s env LC_ALL=C df -Pm -- "$root" 2>/dev/null)" || { unavailable; exit 0; }
  free="$(printf '%s\n' "$sample" | awk '
    NR == 2 && NF >= 6 && $2 ~ /^[0-9]+$/ && $3 ~ /^[0-9]+$/ && $4 ~ /^[0-9]+$/ && $5 ~ /^[0-9]+%$/ {
      free = $4; found = 1
    }
    END { if (NR != 2 || !found) exit 1; print free }
  ' 2>/dev/null)" || { unavailable; exit 0; }
  [[ "$free" =~ ^[0-9]{1,14}$ ]] || { unavailable; exit 0; }
  if (( 10#$free < 5120 )); then
    printf '%s\n' SEMEL_PREFLIGHT_BELOW_FLOOR
  else
    printf '%s\n' SEMEL_PREFLIGHT_READY
  fi
  exit 0
fi

if [[ $# != 1 || $1 != check ]]; then unavailable; exit 1; fi
host="${VPS_HOST:-}"
user_name="${VPS_USER:-}"
port="${VPS_SSH_PORT:-}"
home="${HOME:-}"
[[ "$host" =~ ^[A-Za-z0-9][A-Za-z0-9.-]{0,252}$ &&
   "$user_name" =~ ^[A-Za-z_][A-Za-z0-9_-]{0,63}$ &&
   "$port" =~ ^[0-9]{1,5}$ && "$home" =~ ^/[A-Za-z0-9/._-]+$ ]] || { unavailable; exit 1; }
(( 10#$port >= 1 && 10#$port <= 65535 )) || { unavailable; exit 1; }
[[ -s "$home/.ssh/known_hosts" && -s "$home/.ssh/semel_vps" ]] || { unavailable; exit 1; }

# Only the known_hosts installed in Configure SSH is accepted. No fallback
# to global SSH configuration trust or interactive host-key/password prompts.
reply="$(timeout 50s ssh -T -F /dev/null -i "$home/.ssh/semel_vps" -p "$port" \
  -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=20 \
  -o ServerAliveInterval=5 -o ServerAliveCountMax=3 \
  -o StrictHostKeyChecking=yes -o GlobalKnownHostsFile=/dev/null \
  -o "UserKnownHostsFile=$home/.ssh/known_hosts" \
  "$user_name@$host" 'bash -s -- probe' 2>/dev/null < "${BASH_SOURCE[0]}")" ||
  { unavailable; exit 1; }
case "$reply" in
  SEMEL_PREFLIGHT_READY) printf '%s\n' SEMEL_PREFLIGHT_READY ;;
  SEMEL_PREFLIGHT_WRONG_ARCH) printf '%s\n' SEMEL_PREFLIGHT_WRONG_ARCH; exit 1 ;;
  SEMEL_PREFLIGHT_BELOW_FLOOR) printf '%s\n' SEMEL_PREFLIGHT_BELOW_FLOOR; exit 1 ;;
  *) unavailable; exit 1 ;;
esac
