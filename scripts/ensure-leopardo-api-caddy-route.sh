#!/usr/bin/env bash
set -euo pipefail

mode=${1:?usage: ensure-leopardo-api-caddy-route.sh prepare|attach [file-or-container]}
DOMAIN="api.semelsavunma.com.tr"
NETWORK="leopardo_internal"

api_container="$(docker ps -aq \
  --filter 'label=com.docker.compose.project=leopardo' \
  --filter 'label=com.docker.compose.service=api' | head -n1)"
network_exists=0
if docker network inspect "${NETWORK}" >/dev/null 2>&1; then
  network_exists=1
fi

case "${mode}" in
  prepare)
    caddyfile=${2:-Caddyfile.production}
    [[ -f "${caddyfile}" ]] || { echo "Caddyfile not found: ${caddyfile}" >&2; exit 1; }
    if grep -Fq "${DOMAIN} {" "${caddyfile}"; then
      api_route="$(awk -v domain="${DOMAIN}" '
        !found && index($0, domain " {") { found=1 }
        found {
          line=$0
          opens=gsub(/\{/, "", line)
          closes=gsub(/\}/, "", line)
          depth += opens - closes
          print
          if (depth == 0) exit
        }
      ' "${caddyfile}")"
      [[ "${api_route}" == *"reverse_proxy api:8080"* ]] || {
        echo "${DOMAIN} already exists with a different upstream; refusing to replace it." >&2
        exit 1
      }
      echo "Preserving existing ${DOMAIN} Caddy route."
    elif [[ -n "${api_container}" && "${network_exists}" -eq 1 ]]; then
      cat >>"${caddyfile}" <<'CADDY'

# Leopardo API — preserved by scripts/ensure-leopardo-api-caddy-route.sh
api.semelsavunma.com.tr {
	encode zstd gzip
	reverse_proxy api:8080 {
		header_up Host {host}
		header_up X-Real-IP {remote_host}
		header_up X-Forwarded-Proto {scheme}
	}
}
CADDY
      echo "Added ${DOMAIN} route to this Semel release."
    else
      echo "Leopardo API is not installed yet; no API route added to this Semel release."
    fi
    ;;
  attach)
    caddy_id=${2:?usage: ensure-leopardo-api-caddy-route.sh attach <caddy-container-id> [file]}
    caddyfile=${3:-Caddyfile.production}
    [[ -f "${caddyfile}" ]] || { echo "Caddyfile not found: ${caddyfile}" >&2; exit 1; }
    if ! grep -Fq "${DOMAIN} {" "${caddyfile}" || [[ "${network_exists}" -ne 1 ]]; then
      exit 0
    fi
    [[ -n "${api_container}" ]] || {
      echo "${DOMAIN} route exists but no Leopardo API container was found; leaving Caddy network unchanged."
      exit 0
    }
    on_network="$(docker inspect --format "{{if index .NetworkSettings.Networks \"${NETWORK}\"}}yes{{end}}" "${caddy_id}")"
    if [[ "${on_network}" != "yes" ]]; then
      docker network connect "${NETWORK}" "${caddy_id}"
      echo "Connected Semel Caddy to Docker network ${NETWORK}."
    fi
    ;;
  *)
    echo "Unknown mode: ${mode}" >&2
    exit 2
    ;;
esac
