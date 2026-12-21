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
  backup=unconfirmed
  for file in /opt/semel/backups/predeploy-"${release##*/}"-*.sql.gz; do
    if [[ -f "$file" && -s "$file" && ! -L "$file" ]] &&
      timeout 30 gzip -dc -- "$file" | awk 'NF {nonempty=1} END {exit !nonempty}'; then
      backup=verified
      break
    fi
  done
  [[ "$(readlink -f /opt/semel/current)" == "$release" ]]
  printf '%s:%s:%s\n' "$count" "$digest" "$backup"
} </dev/null
