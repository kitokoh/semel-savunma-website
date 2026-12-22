#!/usr/bin/env bash
set -euo pipefail
sha=${1:?}
[[ "$sha" =~ ^[a-f0-9]{40}$ ]]
dc() { docker compose --project-name semel --env-file /opt/semel/.env -f docker-compose.production.yml "$@"; }
candidate=""
verify_public_routes() {
  local stock_status client_status
  stock_status="$(curl --silent --insecure --output /dev/null --write-out '%{http_code}' --resolve '193.111.76.178:443:127.0.0.1' 'https://193.111.76.178/api/admin/mobile/latest.apk')"
  client_status="$(curl --silent --insecure --output /dev/null --write-out '%{http_code}' --resolve '193.111.76.178:443:127.0.0.1' 'https://193.111.76.178/api/admin/mobile/client/latest.apk')"
  echo "Caddy APK route status: stock=$stock_status client=$client_status"
  [[ "$stock_status" == "401" && "$client_status" == "401" ]]
}
wait_ready() {
  local container=$1 expected_sha=$2
  for i in {1..40}; do
    if docker exec "$container" node -e "(async()=>{const health=await fetch('http://127.0.0.1:3000/api/health',{signal:AbortSignal.timeout(3000)});const h=await health.json();if(!health.ok||!h.ok||h.db?.status!=='ok'||h.version?.commit!=='$expected_sha')throw Error('health/version mismatch: '+JSON.stringify(h));for(const path of ['/api/admin/mobile/latest.apk','/api/admin/mobile/client/latest.apk']){const r=await fetch('http://127.0.0.1:3000'+path,{signal:AbortSignal.timeout(3000)});if(r.status!==401)throw Error(path+': '+r.status)}})().catch(()=>process.exit(1))"; then return 0; fi
    sleep 2
  done
  return 1
}
wait_mailbox() {
  local container=$1
  for i in {1..15}; do
    # Exercise readiness and the actual counters as the unprivileged app.
    # Never read messages, send mail or print the response body.
    if docker exec "$container" node -e '
      const http = require("node:http");
      const timer = setTimeout(() => process.exit(1), 5000);
      function probe(method, path, body) {
        return new Promise((resolve, reject) => {
          const headers = body ? {"Content-Type":"application/json","Content-Length":Buffer.byteLength(body)} : {};
          const req = http.request({socketPath:"/bridge/mail.sock", method, path, headers}, res => {
            if (res.statusCode !== (body ? 200 : 204)) { res.destroy(); reject(); return; }
            let data = "";
            res.on("data", chunk => {
              data += chunk;
              if (data.length > 4096) { res.destroy(); reject(); }
            });
            res.on("error", reject);
            res.on("end", () => resolve(data));
          });
          req.on("error", reject);
          req.end(body);
        });
      }
      (async () => {
        await probe("HEAD", "/health");
        const counts = JSON.parse(await probe("POST", "/", JSON.stringify({action:"inboxNotices"})));
        if (!["generation","info","contact"].every(k => Number.isSafeInteger(counts[k]) && counts[k] >= 0)) throw Error();
        clearTimeout(timer);
      })().catch(() => process.exit(1));
    '; then return 0; fi
    sleep 2
  done
  echo "Mailbox readiness failed: private bridge unavailable from the app." >&2
  return 1
}
verify_android_metadata() {
  local container=$1 flavor
  for flavor in stock client; do
    if [[ -f "android-public/$flavor.json" ]]; then
      docker exec "$container" curl -fsS --max-time 10 "http://127.0.0.1:3000/mobile-updates/v1/$flavor.json" |
        cmp - "android-public/$flavor.json" || return 1
    fi
  done
}
reload() { dc exec -T caddy caddy reload --config - --adapter caddyfile; }
candidate_routes() {
  sed -e "s/reverse_proxy app:3000/reverse_proxy $candidate:3000/" \
      -e "s/forward_auth @stored_files app:3000/forward_auth @stored_files $candidate:3000/" Caddyfile.production
}
api_caddyfile="${PWD}/Caddyfile.production"
bash scripts/ensure-leopardo-api-caddy-route.sh prepare "${api_caddyfile}"
if [[ ! -f /var/log/mail.log.1 ]]; then export SEMEL_PREVIOUS_MAIL_LOG=/dev/null; fi
dc up -d --no-deps --force-recreate mailbox
bridge_source="$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/mail_bridge.py"}}{{.Source}}{{end}}{{end}}' "$(dc ps -q mailbox)")"
[[ "$bridge_source" == "/opt/semel/releases/$sha/scripts/mail_bridge.py" ]] || {
  echo "Mailbox is not running from the selected release." >&2
  exit 1
}
if [[ -n "$(dc ps -q caddy)" ]]; then
  candidate="semel-next-${sha:0:12}-$$"
  echo "Starting candidate $candidate for release $sha"
  grep -q 'reverse_proxy app:3000' Caddyfile.production
  dc run -d --no-deps --name "$candidate" app
  if ! wait_ready "$candidate" "$sha" || ! wait_mailbox "$candidate" || ! verify_android_metadata "$candidate"; then docker rm -f "$candidate"; exit 1; fi
  candidate_routes | reload
  # Leave the candidate serving traffic if replacing the stable service fails.
  # The stable service uses the same Compose project and image tag across
  # release directories. Force recreation so it cannot keep serving the image
  # from the previous release when the configuration hash is unchanged.
  dc up -d --no-deps --force-recreate app
  stable="$(dc ps -q app)"
  echo "Stable container after forced recreation: ${stable:0:12}"
  wait_ready "$stable" "$sha"
  wait_mailbox "$stable"
  verify_android_metadata "$stable"
  reload < Caddyfile.production
  if ! verify_public_routes; then
    candidate_routes | reload
    echo "Stable Caddy routes failed; the validated candidate remains in service."
    exit 1
  fi
  sleep 30
  docker stop -t 30 "$candidate"
  docker rm "$candidate"
else
  dc up -d --force-recreate app caddy
  stable="$(dc ps -q app)"
  echo "Stable container after forced recreation: ${stable:0:12}"
  wait_ready "$stable" "$sha"
  wait_mailbox "$stable"
  verify_android_metadata "$stable"
  verify_public_routes
fi
caddy_id="$(dc ps -q caddy)"
if [[ -n "${caddy_id}" ]]; then
  bash scripts/ensure-leopardo-api-caddy-route.sh attach "${caddy_id}" "${api_caddyfile}"
fi
expected_release="/opt/semel/releases/$sha"
[[ -d "$expected_release" && ! -L "$expected_release" ]] || {
  echo "Release directory is missing or is not a real directory: $expected_release" >&2
  exit 1
}
rm -f /opt/semel/current.next
ln -sT "$expected_release" /opt/semel/current.next
mv -Tf /opt/semel/current.next /opt/semel/current
active_link="$(readlink /opt/semel/current)"
[[ "$active_link" == "$expected_release" ]] || {
  echo "Active release symlink mismatch: expected $expected_release, found $active_link" >&2
  exit 1
}
active_release="$(realpath /opt/semel/current)"
[[ "$active_release" == "$expected_release" ]] || {
  echo "Active release mismatch: expected $expected_release, found $active_release" >&2
  exit 1
}
echo "Serving release: $sha"
