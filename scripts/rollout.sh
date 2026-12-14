#!/usr/bin/env bash
set -euo pipefail
sha=${1:?}
[[ "$sha" =~ ^[a-f0-9]{40}$ ]]
dc() { docker compose --project-name semel --env-file /opt/semel/.env -f docker-compose.production.yml "$@"; }
wait_ready() {
  for i in {1..40}; do
    if docker exec "$1" node -e "(async()=>{const health=await fetch('http://127.0.0.1:3000/api/health',{signal:AbortSignal.timeout(3000)});const h=await health.json();if(!health.ok||!h.ok||h.db?.status!=='ok')throw Error('health');for(const path of ['/api/admin/mobile/latest.apk','/api/admin/mobile/client/latest.apk']){const r=await fetch('http://127.0.0.1:3000'+path,{signal:AbortSignal.timeout(3000)});if(r.status!==401)throw Error(path+': '+r.status)}})().catch(()=>process.exit(1))"; then return 0; fi
    sleep 2
  done
  return 1
}
reload() { dc exec -T caddy caddy reload --config - --adapter caddyfile; }
if [[ -n "$(dc ps -q caddy)" ]]; then
  candidate="semel-next-${sha:0:12}-$$"
  grep -q 'reverse_proxy app:3000' Caddyfile.production
  dc run -d --no-deps --name "$candidate" app
  if ! wait_ready "$candidate"; then docker rm -f "$candidate"; exit 1; fi
  sed "s/reverse_proxy app:3000/reverse_proxy $candidate:3000/" Caddyfile.production | reload
  # Leave the candidate serving traffic if replacing the stable service fails.
  # The stable service uses the same Compose project and image tag across
  # release directories. Force recreation so it cannot keep serving the image
  # from the previous release when the configuration hash is unchanged.
  dc up -d --no-deps --force-recreate app
  wait_ready "$(dc ps -q app)"
  reload < Caddyfile.production
  sleep 30
  docker stop -t 30 "$candidate"
  docker rm "$candidate"
else
  dc up -d --force-recreate app caddy
  wait_ready "$(dc ps -q app)"
fi
ln -sfn "$PWD" /opt/semel/current.next
mv -Tf /opt/semel/current.next /opt/semel/current

