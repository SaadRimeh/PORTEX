# Local network

Recommended path: employee browser → terminal LAN/DNS → host firewall → Nginx → frontend/backend → internal PostgreSQL/Redis. Assign a stable server address, publish an internal DNS name such as `portex.terminal.lan`, and use an internally trusted TLS certificate. Normal use has no CDN, cloud, external auth or external AI dependency.

Allow inbound client traffic only to the Nginx port. Allow administration only from a management VLAN. Keep database/Redis on the internal Compose network. Backups should leave the host through a controlled encrypted path. Record NTP/timezone policy; PostgreSQL stores UTC while `TERMINAL_TIMEZONE` controls display/business reporting.

When troubleshooting: verify `docker compose ps`, `/health/live`, `/health/ready`, browser developer network errors, DNS, firewall and certificate chain in that order. Do not weaken CORS or publish data services as a shortcut.
