#!/usr/bin/env bash
# Build a checksum-pinned image bundle, resume its SFTP upload only when the
# remote prefix matches, then load and verify it on the VDS.
set -euo pipefail
set +x

sha="${GITHUB_SHA:-}"
host="${VPS_HOST:-}"
user_name="${VPS_USER:-}"
port="${VPS_SSH_PORT:-}"
[[ "$sha" =~ ^[0-9a-f]{40}$ && "$host" =~ ^[A-Za-z0-9.-]+$ &&
   "$user_name" =~ ^[A-Za-z_][A-Za-z0-9_-]*$ && "$port" =~ ^[0-9]{1,5}$ ]] || {
  echo "Invalid image-transfer target." >&2
  exit 1
}
(( 10#$port >= 1 && 10#$port <= 65535 ))
test -s "$HOME/.ssh/semel_vps"
test -s "$HOME/.ssh/known_hosts"

runner_temp="${RUNNER_TEMP:-/tmp}"
mkdir -p "$runner_temp"
archive="$runner_temp/semel-images-${sha}.tar.gz"
remote_archive="/opt/semel/incoming/${sha}.docker.tar.gz"
destination="$user_name@$host"
ssh_options=(-i "$HOME/.ssh/semel_vps" -p "$port" -o IdentitiesOnly=yes -o BatchMode=yes
  -o ConnectTimeout=20 -o ServerAliveInterval=15 -o ServerAliveCountMax=12
  -o TCPKeepAlive=yes -o StrictHostKeyChecking=yes -o GlobalKnownHostsFile=/dev/null
  -o "UserKnownHostsFile=$HOME/.ssh/known_hosts")
sftp_options=(-i "$HOME/.ssh/semel_vps" -P "$port" -o IdentitiesOnly=yes -o BatchMode=yes
  -o ConnectTimeout=20 -o ServerAliveInterval=15 -o ServerAliveCountMax=12
  -o TCPKeepAlive=yes -o StrictHostKeyChecking=yes -o GlobalKnownHostsFile=/dev/null
  -o "UserKnownHostsFile=$HOME/.ssh/known_hosts")

echo "Saving verified app and migration images into a compressed runner archive."
docker save semel-app:latest semel-migrate:latest | gzip -1 > "$archive"
test -s "$archive"
archive_size="$(stat -c %s "$archive")"
archive_sha="$(sha256sum "$archive" | cut -d ' ' -f 1)"
[[ "$archive_size" =~ ^[1-9][0-9]{0,11}$ && "$archive_sha" =~ ^[0-9a-f]{64}$ ]]
echo "Compressed Docker bundle: $archive_size bytes; SHA-256 $archive_sha."

ssh "${ssh_options[@]}" "$destination" "install -d -m 700 /opt/semel/incoming"
free_bytes="$(ssh "${ssh_options[@]}" "$destination" \
  "python3 -c 'import shutil; print(shutil.disk_usage(\"/opt/semel\").free)'" )"
[[ "$free_bytes" =~ ^[0-9]{1,16}$ ]]
required_bytes=$((archive_size + 3 * 1024 * 1024 * 1024))
(( free_bytes >= required_bytes )) || {
  echo "The VDS does not have room for a resumable image bundle plus the 3 GiB safety margin." >&2
  exit 1
}

remote_size="$(ssh "${ssh_options[@]}" "$destination" \
  "if test -f '$remote_archive' && test ! -L '$remote_archive'; then stat -c %s '$remote_archive'; else echo 0; fi")"
[[ "$remote_size" =~ ^[0-9]{1,12}$ ]] || { echo "Invalid remote partial size." >&2; exit 1; }
if (( remote_size > archive_size )); then remote_size=0; fi
if (( remote_size > 0 )); then
  local_prefix="$(head -c "$remote_size" "$archive" | sha256sum | cut -d ' ' -f 1)"
  remote_prefix="$(ssh "${ssh_options[@]}" "$destination" \
    "head -c '$remote_size' '$remote_archive' | sha256sum | cut -d ' ' -f 1")"
  if [[ "$local_prefix" != "$remote_prefix" ]]; then
    echo "Discarding an image-transfer fragment whose bytes do not match this build."
    remote_size=0
  else
    echo "Resuming the matching image archive at byte $remote_size."
  fi
fi
if (( remote_size == 0 )); then
  ssh "${ssh_options[@]}" "$destination" "rm -f -- '$remote_archive' && umask 077 && : > '$remote_archive'"
fi

batch="$(mktemp)"
trap 'rm -f -- "$batch"' EXIT
printf 'put -a %s %s\n' "$archive" "$remote_archive" > "$batch"
transferred=false
for attempt in 1 2 3; do
  echo "Resumable image upload attempt $attempt of 3."
  if timeout 22m sftp "${sftp_options[@]}" -b "$batch" "$destination"; then
    :
  else
    echo "Upload attempt $attempt ended early; checking the exact remote prefix before resuming." >&2
  fi
  final_size="$(ssh "${ssh_options[@]}" "$destination" \
    "if test -f '$remote_archive' && test ! -L '$remote_archive'; then stat -c %s '$remote_archive'; else echo 0; fi")"
  [[ "$final_size" =~ ^[0-9]{1,12}$ ]] || { echo "Invalid uploaded image size." >&2; exit 1; }
  echo "VDS has $final_size of $archive_size compressed image bytes."
  if (( final_size == archive_size )); then
    final_sha="$(ssh "${ssh_options[@]}" "$destination" "sha256sum '$remote_archive' | cut -d ' ' -f 1")"
    if [[ "$final_sha" == "$archive_sha" ]]; then transferred=true; break; fi
  fi
  (( attempt < 3 )) || break
  if (( final_size > archive_size )); then
    ssh "${ssh_options[@]}" "$destination" "rm -f -- '$remote_archive' && umask 077 && : > '$remote_archive'"
  else
    local_prefix="$(head -c "$final_size" "$archive" | sha256sum | cut -d ' ' -f 1)"
    remote_prefix="$(ssh "${ssh_options[@]}" "$destination" \
      "head -c '$final_size' '$remote_archive' | sha256sum | cut -d ' ' -f 1")"
    if [[ "$local_prefix" != "$remote_prefix" ]]; then
      ssh "${ssh_options[@]}" "$destination" "rm -f -- '$remote_archive' && umask 077 && : > '$remote_archive'"
    fi
  fi
done
[[ "$transferred" == true ]] || { echo "The VDS image bundle failed its size or SHA-256 check after three attempts." >&2; exit 1; }

echo "Remote bundle verified; loading both Docker images on the VDS."
remote_load="bash -o pipefail -c 'gzip -t \"$remote_archive\" && gzip -dc \"$remote_archive\" | docker load && rm -f -- \"$remote_archive\"'"
ssh "${ssh_options[@]}" "$destination" "$remote_load"
rm -f -- "$archive"
