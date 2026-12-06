#!/usr/bin/env sh
set -eu
if [ ! -f .env ]; then
  echo "Missing .env. Copy .env.example to .env and replace every CHANGE_ME value."
  exit 1
fi
docker compose up --build -d
docker compose ps
echo "PORTEX is starting at http://localhost:8080"
