#!/usr/bin/env sh
set -eu
if [ "$#" -ne 1 ]; then echo "Usage: restore.sh path/to/portex.dump"; exit 2; fi
dump=$1
if [ ! -f "$dump" ]; then echo "Backup not found: $dump"; exit 2; fi
echo "This replaces the PORTEX database. Set CONFIRM_PORTEX_RESTORE=YES to continue."
if [ "${CONFIRM_PORTEX_RESTORE:-}" != "YES" ]; then exit 3; fi
docker compose exec -T postgres pg_restore -U "${POSTGRES_USER:-portex}" -d "${POSTGRES_DB:-portex}" --clean --if-exists --no-owner < "$dump"
docker compose exec -T postgres psql -U "${POSTGRES_USER:-portex}" -d "${POSTGRES_DB:-portex}" -c "SELECT COUNT(*) AS users FROM \"User\";"
echo "Restore completed and basic verification query passed."
