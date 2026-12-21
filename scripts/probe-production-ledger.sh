#!/usr/bin/env bash
# Read only the migration ledger. Never export rows or archive contents.
set -euo pipefail
{
  export LC_ALL=C
  release="$(readlink -f /opt/semel/current)"
  [[ "$release" =~ ^/opt/semel/releases/[0-9a-f]{40}$ ]]
  ledger="$(docker exec -e PGOPTIONS='-c default_transaction_read_only=on -c statement_timeout=8000' semel-db-1 \
    sh -lc 'psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT created_at, hash FROM drizzle.__drizzle_migrations"' | sort)"
  [[ -n "$ledger" ]]
  count="$(printf '%s\n' "$ledger" | wc -l)"
  digest="$(printf '%s\n' "$ledger" | sha256sum | cut -d ' ' -f1)"
  # Diagnose a mismatch against this server's own SQL files. Indices are
  # one-based journal positions, never database IDs, timestamps or hashes.
  details=""
  if [[ -d "$release/drizzle/migrations" ]]; then
    details="$(python3 -I - "$release/drizzle/migrations" 3<<< "$ledger" <<'PY'
from collections import Counter
from hashlib import sha256
import json, os, re, sys
from pathlib import Path
folder = Path(sys.argv[1])
entries = json.loads((folder / "meta/_journal.json").read_bytes())["entries"]
with os.fdopen(3) as rows:
    actual = Counter(line.rstrip("\n") for line in rows)
flags = []
for i, item in enumerate(entries, 1):
    if not re.fullmatch(r"[a-zA-Z0-9_]+", item["tag"]):
        sys.exit(1)
    raw = (folder / (item["tag"] + ".sql")).read_bytes()
    stamp = str(item["when"]) + "|"
    key = stamp + sha256(raw).hexdigest()
    win = stamp + sha256(raw.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")).hexdigest()
    original = stamp + sha256(raw.partition(b"\n")[2]).hexdigest()
    if actual[key]:
        actual[key] -= 1
        continue
    if actual[win]:
        flags.append("crlf" + str(i))
        actual[win] -= 1
    elif i in (59, 60) and raw.startswith(b"-- DATA-SAFETY-REVIEWED: ") and actual[original]:
        flags.append("annotation" + str(i))
        actual[original] -= 1
    elif any(k.startswith(stamp) and n for k,n in actual.items()):
        flags.append("changed" + str(i))
    else:
        flags.append("missing" + str(i))
flags.append("unmatched" + str(sum(actual.values())))
print(":" + ",".join(flags))
PY
)"
  fi
  backup=unconfirmed
  for file in /opt/semel/backups/predeploy-"${release##*/}"-*.sql.gz; do
    if [[ -f "$file" && -s "$file" && ! -L "$file" ]] &&
      timeout 30 gzip -dc -- "$file" | awk 'NF {nonempty=1} END {exit !nonempty}'; then
      backup=verified
      break
    fi
  done
  [[ "$(readlink -f /opt/semel/current)" == "$release" ]]
  printf '%s:%s:%s%s\n' "$count" "$digest" "$backup" "$details"
} </dev/null
