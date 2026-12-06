#!/usr/bin/env sh
set -eu
stamp=$(date -u +%Y%m%dT%H%M%SZ)
destination=${1:-./backups}
mkdir -p "$destination"
docker compose exec -T postgres pg_dump -U "${POSTGRES_USER:-portex}" -d "${POSTGRES_DB:-portex}" --format=custom > "$destination/portex-$stamp.dump"
tar -czf "$destination/portex-documents-$stamp.tar.gz" -C uploads .
sha256sum "$destination/portex-$stamp.dump" "$destination/portex-documents-$stamp.tar.gz" > "$destination/portex-$stamp.sha256"
echo "Backup written to $destination with SHA-256 verification file."
