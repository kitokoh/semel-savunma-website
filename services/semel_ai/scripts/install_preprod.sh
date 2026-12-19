#!/usr/bin/env bash
# Start only this project, with simulation mode and a loopback port.
# No system upgrades, proxy modifications, mail configuration, or firewall changes.
set -euo pipefail
cd "$(dirname "$0")/.."
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  echo "Docker Engine et le plugin Compose doivent être installés par l'administrateur."; exit 1
fi
if [ ! -f .env ]; then
  umask 077
  cp .env.example .env
fi
if ! grep -Eq '^SEND_MODE=simulate[[:space:]]*$' .env || grep -Eq '^SEND_MODE=live' .env; then
  echo "Refus : .env doit être explicitement en simulation."; exit 1
fi
echo "Ressources actuelles :"
free -h
df -h .
echo "Validation Compose du projet isolé..."
docker compose -p ai-outreach-preprod config --quiet
# Use explicit service names: optional local AI/search are not started.
docker compose -p ai-outreach-preprod up -d --build web worker
docker compose -p ai-outreach-preprod ps
echo "Préproduction démarrée en simulation sur 127.0.0.1:8087."
echo "Initialise un compte une seule fois :"
echo "docker compose -p ai-outreach-preprod exec web python -m app admin --email TON_ADRESSE --workspace CML"
echo "Connecte ensuite le portail au proxy HTTPS existant ou utilise un tunnel SSH de test."
