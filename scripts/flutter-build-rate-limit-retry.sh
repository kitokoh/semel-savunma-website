#!/usr/bin/env bash
set -euo pipefail

if [[ $# -eq 0 ]]; then
  echo "Usage: flutter-build-rate-limit-retry.sh command [args...]" >&2
  exit 2
fi

log="$(mktemp "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/semel-flutter-build.XXXXXX")"
trap 'rm -f -- "$log"' EXIT

for attempt in 1 2 3; do
  if "$@" 2>&1 | tee "$log"; then
    exit 0
  fi
  if ! grep -Eiq 'HTTP[^[:cntrl:]]*429|status code 429|429 Too Many Requests' "$log"; then
    exit 1
  fi
  if (( attempt == 3 )); then
    echo "Flutter build still rate-limited after three attempts." >&2
    exit 1
  fi
  sleep "$((attempt * 20))"
done
