#!/usr/bin/env sh
set -eu
docker compose down
echo "PORTEX stopped. Persistent volumes were preserved."
