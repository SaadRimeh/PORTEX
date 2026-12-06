# Deployment

## Windows one-click local deployment

Double-click `START.bat` or the **PORTEX START** desktop shortcut. This path does not use Docker. It creates a dedicated PostgreSQL 17 cluster and private settings under the project, applies migrations, idempotently loads the demo seed, starts the backend on port 3000 and Vite frontend on port 5173, waits for their health checks, and opens the application.

Runtime database, logs, and PID files live under the Git-ignored `.portex-data` directory on the same drive as the project. `STOP.bat` terminates only the PORTEX-managed Node processes and stops that dedicated database cleanly; it never removes the database directory. Re-running START is safe and does not create duplicate services.

Redis is optional in this single-backend topology. Socket.IO uses its in-process adapter when Redis is unavailable. The BullMQ worker and cross-process Socket.IO adapter remain part of the containerized/production topology.

## Optional Docker Compose

On Linux/macOS, copy `.env.example` to `.env`, replace every `CHANGE_ME`, and run `./START.sh`. Compose waits for PostgreSQL/Redis health, applies migrations, optionally seeds the demo, then starts backend, worker, frontend and gateway.

Persistent volumes: `portex_postgres`, `portex_redis`, `portex_uploads`. `docker compose down` preserves all three. Never use `down -v` without a verified backup and explicit data-loss approval.

## TLS and firewall

Place administrator-provided certificates under `infrastructure/nginx/certs` and add a TLS server block based on the local certificate policy. Permit only employee LAN ranges to TCP 8080 (or the selected HTTPS port). Do not publish PostgreSQL 5432 or Redis 6379. Restrict server management access and patch the host and images.

## Production checklist

- Unique database and JWT secrets; `RUN_DEMO_SEED=false`; unique accounts and passwords.
- HTTPS-only cookies and trusted certificate/DNS.
- Tested backup schedule and an off-host copy.
- Central logs/metrics and alert ownership.
- Capacity and failover tests on target hardware.
- Virus/malware scanning and content rules before enabling document uploads.
- Change control for migrations and terminal configuration.

Single-host Compose has downtime and a shared failure domain. No zero-downtime or HA claim is made.
