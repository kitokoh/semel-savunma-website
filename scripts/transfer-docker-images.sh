#!/usr/bin/env bash
# Build a checksum-pinned image bundle, resume its SFTP upload only when the
# remote prefix matches, then load and verify it on the VDS.
#
# Issue #164: the previous version could sit silently for 30 minutes inside
# `docker save | gzip | ssh docker load`. This version:
#   * measures the real image sizes before transfer and refuses early when the
#     VDS cannot hold the bundle plus the safety margin;
#   * reports byte counters while the upload runs (no silent transfer);
#   * derives the per-attempt timeout from the throughput actually observed,
#     with an explicit TRANSFER_TIMEOUT signal instead of a silent kill;
#   * verifies the loaded image identities (digests) on the VDS before the
#     caller is allowed to back up, migrate or activate anything.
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

# --- 1. Measure the real image sizes before building the bundle -------------
image_ids=()
image_sizes=()
for image in semel-app:latest semel-migrate:latest; do
  ident="$(docker image inspect -f '{{.Id}}' "$image")"
  size="$(docker image inspect -f '{{.Size}}' "$image")"
  [[ "$ident" =~ ^sha256:[0-9a-f]{64}$ && "$size" =~ ^[0-9]{1,15}$ ]] || {
    echo "Cannot measure the local image $image." >&2
    exit 1
  }
  image_ids+=("$ident")
  image_sizes+=("$size")
  echo "Local image $image: $size bytes, $ident"
done
total_image_bytes=$(( image_sizes[0] + image_sizes[1] ))
echo "Total uncompressed image size: $total_image_bytes bytes."

echo "Saving verified app and migration images into a compressed runner archive."
docker save semel-app:latest semel-migrate:latest | gzip -1 > "$archive"
test -s "$archive"
archive_size="$(stat -c %s "$archive")"
archive_sha="$(sha256sum "$archive" | cut -d ' ' -f 1)"
[[ "$archive_size" =~ ^[1-9][0-9]{0,11}$ && "$archive_sha" =~ ^[0-9a-f]{64}$ ]]
echo "Compressed Docker bundle: $archive_size bytes; SHA-256 $archive_sha."

# --- 2. Check the VDS has room for the bundle plus the safety margin --------
ssh "${ssh_options[@]}" "$destination" "install -d -m 700 /opt/semel/incoming"
free_bytes="$(ssh "${ssh_options[@]}" "$destination" \
  "python3 -c 'import shutil; print(shutil.disk_usage(\"/opt/semel\").free)'" )"
[[ "$free_bytes" =~ ^[0-9]{1,16}$ ]]
required_bytes=$((archive_size + 3 * 1024 * 1024 * 1024))
if (( free_bytes < required_bytes )); then
  echo "TRANSFER_DISK_LOW: the VDS has $free_bytes bytes free, $required_bytes required for the bundle plus the 3 GiB safety margin." >&2
  exit 1
fi
echo "VDS free space: $free_bytes bytes (required $required_bytes)."

# --- 3. Resume only from a matching remote prefix ---------------------------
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

# --- 4. Upload with progress counters and a throughput-derived timeout ------
batch="$(mktemp)"
progress_pid=""
cleanup() {
  if [[ -n "$progress_pid" ]]; then kill "$progress_pid" 2>/dev/null || true; fi
  rm -f -- "$batch"
}
trap cleanup EXIT
printf 'put -a %s %s\n' "$archive" "$remote_archive" > "$batch"

# Poll the remote size while sftp runs so a stalled transfer is visible.
report_progress() {
  local last=0 now
  while sleep 15; do
    now="$(ssh "${ssh_options[@]}" "$destination" \
      "if test -f '$remote_archive' && test ! -L '$remote_archive'; then stat -c %s '$remote_archive'; else echo 0; fi" 2>/dev/null || echo 0)"
    [[ "$now" =~ ^[0-9]{1,12}$ ]] || now=0
    if (( now != last )); then
      echo "Transfer progress: $now / $archive_size bytes ($(( now * 100 / archive_size ))%)."
      last=$now
    fi
  done
}

transferred=false
attempt_timeout=1320   # 22 minutes for the first attempt
for attempt in 1 2 3; do
  echo "Resumable image upload attempt $attempt of 3 (timeout ${attempt_timeout}s)."
  started="$(date +%s)"
  report_progress &
  progress_pid=$!
  if timeout "${attempt_timeout}s" sftp "${sftp_options[@]}" -b "$batch" "$destination"; then
    :
  else
    status=$?
    if (( status == 124 )); then
      echo "TRANSFER_TIMEOUT: upload attempt $attempt exceeded ${attempt_timeout}s; the remote prefix is kept for resume." >&2
    else
      echo "Upload attempt $attempt ended early; checking the exact remote prefix before resuming." >&2
    fi
  fi
  kill "$progress_pid" 2>/dev/null || true
  wait "$progress_pid" 2>/dev/null || true
  progress_pid=""
  elapsed=$(( $(date +%s) - started ))
  (( elapsed < 1 )) && elapsed=1

  final_size="$(ssh "${ssh_options[@]}" "$destination" \
    "if test -f '$remote_archive' && test ! -L '$remote_archive'; then stat -c %s '$remote_archive'; else echo 0; fi")"
  [[ "$final_size" =~ ^[0-9]{1,12}$ ]] || { echo "Invalid uploaded image size." >&2; exit 1; }
  echo "VDS has $final_size of $archive_size compressed image bytes."
  if (( final_size == archive_size )); then
    final_sha="$(ssh "${ssh_options[@]}" "$destination" "sha256sum '$remote_archive' | cut -d ' ' -f 1")"
    if [[ "$final_sha" == "$archive_sha" ]]; then transferred=true; break; fi
  fi
  (( attempt < 3 )) || break

  # Derive the next timeout from the throughput actually observed, with a
  # floor of 5 minutes and a ceiling of 25 minutes.
  moved=$(( final_size - remote_size ))
  (( moved < 0 )) && moved=0
  remaining=$(( archive_size - final_size ))
  if (( moved > 0 )); then
    rate=$(( moved / elapsed ))
    (( rate < 1 )) && rate=1
    needed=$(( remaining / rate * 2 + 60 ))
    (( needed < 300 )) && needed=300
    (( needed > 1500 )) && needed=1500
    attempt_timeout=$needed
    echo "Observed throughput: $rate bytes/s; next attempt timeout ${attempt_timeout}s for $remaining remaining bytes."
  fi

  if (( final_size > archive_size )); then
    ssh "${ssh_options[@]}" "$destination" "rm -f -- '$remote_archive' && umask 077 && : > '$remote_archive'"
  else
    local_prefix="$(head -c "$final_size" "$archive" | sha256sum | cut -d ' ' -f 1)"
    remote_prefix="$(ssh "${ssh_options[@]}" "$destination" \
      "head -c '$final_size' '$remote_archive' | sha256sum | cut -d ' ' -f 1")"
    if [[ "$local_prefix" != "$remote_prefix" ]]; then
      echo "Discarding an image-transfer fragment whose bytes do not match this build."
      ssh "${ssh_options[@]}" "$destination" "rm -f -- '$remote_archive' && umask 077 && : > '$remote_archive'"
    else
      echo "Resuming the matching image archive at byte $final_size."
    fi
  fi
done
[[ "$transferred" == true ]] || { echo "The VDS image bundle failed its size or SHA-256 check after three attempts." >&2; exit 1; }

# --- 5. Load and verify the image identities on the VDS ---------------------
echo "Remote bundle verified; loading both Docker images on the VDS."
remote_load="bash -o pipefail -c 'gzip -t \"$remote_archive\" && gzip -dc \"$remote_archive\" | docker load && rm -f -- \"$remote_archive\"'"
ssh "${ssh_options[@]}" "$destination" "$remote_load"

for index in 0 1; do
  image="semel-app:latest"
  (( index == 1 )) && image="semel-migrate:latest"
  expected="${image_ids[$index]}"
  actual="$(ssh "${ssh_options[@]}" "$destination" "docker image inspect -f '{{.Id}}' '$image'")"
  if [[ "$actual" != "$expected" ]]; then
    echo "TRANSFER_IMAGE_MISMATCH: $image on the VDS is $actual, expected $expected." >&2
    exit 1
  fi
  echo "Verified $image on the VDS: $actual"
done
rm -f -- "$archive"
echo "TRANSFER_VERIFIED=$sha"
