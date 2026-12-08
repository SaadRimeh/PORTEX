<div align="center">

# PORTEX

### A full-stack Terminal Operating System demonstration

Operational workflows for vessels, containers, yard planning, gates, customs, equipment, finance, maintenance, reporting, and administration—all backed by PostgreSQL.

[![CI](https://github.com/SaadRimeh/PORTEX/actions/workflows/ci.yml/badge.svg)](https://github.com/SaadRimeh/PORTEX/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-24%2B-339933?logo=node.js&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)

[Quick start](#quick-start-windows--no-docker) · [Features](#features) · [Architecture](#architecture) · [Demo accounts](#demo-accounts) · [Documentation](#documentation)

</div>

![PORTEX terminal control center](docs/images/dashboard.png)

> [!IMPORTANT]
> PORTEX is a portfolio and technical demonstration system built with fictional data. It is not a certified production TOS, vessel stability tool, customs gateway, financial platform, or safety system.

## Why PORTEX?

PORTEX demonstrates how a modern terminal operating platform can coordinate complex, permission-sensitive workflows without relying on hosted services. The application runs locally, persists all operational state in PostgreSQL, supports English and Arabic/RTL, and provides deterministic demo data for repeatable evaluation.

The backend is a strict TypeScript modular monolith with transactional domain operations. The frontend is a responsive React workspace with live database KPIs, operational tables, vessel planning, and an interactive Konva yard map. Authentication, authorization, organization isolation, auditability, concurrency rules, and idempotency are enforced on the server—not only in the interface.

## Features

| Area | Implemented capabilities |
|---|---|
| **Identity & security** | Argon2id passwords, short-lived JWT access tokens, rotating HttpOnly refresh sessions, lockout, session revocation, database-backed RBAC, organization scoping, audit records, user activation and password reset |
| **Containers** | Physical container/visit separation, ISO 6346 validation, import/export/transshipment lifecycles, search, filters, histories, holds, reefer readings, CSV export, and duplicate prevention |
| **Yard operations** | Terminal/block/slot hierarchy, live interactive map, ranked slot recommendations, atomic placement and relocation, stack support, top-access retrieval, reefer/hazardous/restricted-slot checks |
| **Vessels & berths** | Vessel registry, IMO validation, visit planning, move summaries, 14-day berth Gantt, reservation create/edit/cancel, capacity checks, buffers, and database-enforced overlap prevention |
| **Gate & customs** | Appointments, idempotent gate-in/out, eligibility checks, declarations, multiple simultaneous holds/releases, status history, and organization isolation |
| **Equipment & maintenance** | Equipment registry, state tracking, exclusive active assignments, maintenance work orders, operating hours, downtime, and operational work-order histories |
| **Finance** | Decimal tariffs, immutable issued invoices, line items, partial/full idempotent payments, balances, concurrency-safe overpayment prevention, and scoped finance reporting |
| **Realtime & reporting** | Authenticated Socket.IO rooms, transactional outbox, organization-safe events, persistent notifications, live KPIs, CSV formula neutralization, and limited EDI preview |
| **User experience** | Responsive desktop-first interface, English/Arabic RTL, dark mode, accessible form alternatives, live connection state, charts, tables, and role-aware navigation |
| **Operations & QA** | One-click Windows startup, local backup/restore verification, Docker Compose topology, Nginx, CI, Vitest, PostgreSQL integration tests, Playwright, and k6 scenarios |

## Product views

<table>
  <tr>
    <td width="50%"><img src="docs/images/yard-map.png" alt="Interactive PORTEX yard map"></td>
    <td width="50%"><img src="docs/images/berth-schedule.png" alt="PORTEX berth scheduling Gantt"></td>
  </tr>
  <tr>
    <td align="center"><strong>Interactive yard control</strong></td>
    <td align="center"><strong>Live berth planning</strong></td>
  </tr>
</table>

## Quick start: Windows — no Docker

### Prerequisites

- Windows 10/11
- [Node.js 24+](https://nodejs.org/)
- npm 11+
- PostgreSQL 17 installed in the default location: `C:\Program Files\PostgreSQL\17`

### Run

```powershell
git clone https://github.com/SaadRimeh/PORTEX.git
cd PORTEX
npm install
./START.bat
```

`START.bat` performs the complete local setup:

1. creates private Git-ignored settings in `.env.local`;
2. initializes a dedicated PostgreSQL cluster under `.portex-data/postgres`;
3. applies Prisma migrations and loads deterministic fictional data;
4. starts the API on port `3000` and frontend on port `5173`;
5. waits for both health checks and opens the browser.

Open **http://localhost:5173**. Use `STOP.bat` to stop all PORTEX-managed processes without deleting data. Re-running START is safe and does not create duplicate services.

### One-click backup

Run `BACKUP.bat` to create:

- a PostgreSQL custom-format dump;
- an uploads archive;
- a SHA-256 verification manifest.

Artifacts are written to the Git-ignored `backups/` directory. A dump can be verified non-destructively in an isolated temporary database:

```powershell
./scripts/verify-backup-restore.ps1 -BackupPath ./backups/portex-<timestamp>.dump
```

## Demo accounts

All fictional demo accounts use the password **`PortexDemo2026!`**.

| Username | Role | Suggested evaluation scenario |
|---|---|---|
| `admin` | Super administrator | Manage users, reset credentials, inspect permissions, health, KPIs, and audit history |
| `operations` | Operations manager | Monitor terminal activity, containers, vessel calls, equipment, and work orders |
| `yard` | Yard operator | Inspect blocks, review slot recommendations, place or relocate a container |
| `gate` | Gate operator | Process an eligible truck/container gate-in or gate-out and observe hold blocking |
| `planner` | Vessel planner | Register a vessel visit and create, edit, or cancel a berth reservation |
| `finance` | Finance officer | Inspect invoices and record partial/full idempotent payments |
| `auditor` | Auditor | Review authorized read-only operational, financial, security, and audit records |
| `maintenance` | Maintenance officer | Review equipment and progress maintenance work orders |
| `customs` | Customs officer | Submit a declaration, place a customs hold, and issue an authorized release |
| `agent` | Shipping agent | Verify strict access to records belonging only to the agent's organization |

## Architecture

```mermaid
flowchart LR
    Browser[React browser client] -->|REST + Socket.IO| API[Express modular monolith]
    API --> Auth[Auth / RBAC / organization scope]
    API --> Domain[Operational domain services]
    Auth --> PostgreSQL[(PostgreSQL 17)]
    Domain --> PostgreSQL
    Domain --> Outbox[Transactional outbox]
    Outbox --> Browser
    API -. optional multi-process fan-out .-> Redis[(Redis)]
    Worker[BullMQ worker] -. scheduled jobs .-> Redis
    Worker --> PostgreSQL
```

PostgreSQL is authoritative. Redis is optional for the native single-backend setup and is used by the containerized topology for Socket.IO fan-out and BullMQ jobs. Operational transactions never rely on Redis for durable state.

### Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query/Table, React Router, Zustand, React Hook Form, Zod, Recharts, React Konva, i18next, Socket.IO Client |
| Backend | Node.js 24, Express 5, TypeScript, Prisma, Zod, Socket.IO, BullMQ, Pino, Swagger/OpenAPI |
| Data | PostgreSQL 17, Redis 7.4 in the multi-process topology |
| Security | Argon2id, JOSE/JWT, HttpOnly refresh cookies, Helmet, CORS, rate limiting, server-side RBAC and resource authorization |
| Quality | Vitest, Supertest, Playwright, k6, ESLint, strict TypeScript, GitHub Actions |
| Deployment | Native Windows launcher, Docker Compose, Nginx, persistent storage, backup/restore tooling |

## Data and transactional guarantees

- PostgreSQL constraints prevent duplicate yard occupancy and overlapping buffered berth reservations.
- Serializable yard moves lock container and stack state before placement or retrieval.
- Payment and gate operations support idempotency keys and reject payload reuse.
- Concurrent overpayment cannot create a negative invoice balance.
- Active equipment assignments are protected by partial uniqueness.
- Container, customs, finance, report, dashboard, and realtime access is organization-scoped for agents.
- Credential changes revoke active sessions and create non-sensitive audit records.

See [Business Rules](docs/BUSINESS_RULES.md), [Database Design](docs/DATABASE.md), and [Security](docs/SECURITY.md) for details.

## Optional Docker topology

For the full PostgreSQL + Redis + backend + worker + frontend + Nginx topology:

```bash
cp .env.example .env
# Replace every CHANGE_ME value before continuing.
docker compose up --build --wait
```

Open **http://localhost:8080**. Docker volumes preserve PostgreSQL, Redis, and uploaded documents. Never use `docker compose down -v` without a verified backup and explicit data-loss approval.

## Development

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Useful endpoints:

- Frontend: `http://localhost:5173`
- Readiness: `http://localhost:3000/health/ready`
- Liveness: `http://localhost:3000/health/live`
- Swagger UI: `http://localhost:3000/api/docs`

## Testing and verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx playwright test
```

Current verified workspace results:

- strict backend and frontend type checks: **pass**;
- zero-warning ESLint: **pass**;
- unit/component suite: **19 backend + 2 frontend tests pass**;
- seeded PostgreSQL acceptance suite: **11 tests pass**;
- Playwright: **3 tests pass**, including authenticated realtime propagation between two isolated browser sessions;
- native START → STOP → START persistence drill: **pass**;
- custom-format backup and isolated restore verification: **pass**.

Database-only tests are opt-in to protect developer databases. See [Testing](docs/TESTING.md) and the evidence ledger in [PROGRESS.md](PROGRESS.md). Capacity claims are intentionally withheld until k6 is run on documented target hardware.

## Project structure

```text
PORTEX/
├── backend/
│   ├── prisma/              # Schema, migration, deterministic seed
│   ├── src/                 # API, modules, auth, sockets, jobs, infrastructure
│   └── tests/               # Unit and PostgreSQL integration tests
├── frontend/
│   └── src/                 # Pages, components, API client, stores, localization
├── docs/                    # Architecture, security, manuals, operations, testing
├── e2e/                     # Playwright browser acceptance tests
├── infrastructure/          # Nginx and container backup assets
├── load-tests/              # k6 scenarios
├── scripts/                 # Native start/stop/backup and capture utilities
├── docker-compose.yml
├── START.bat / STOP.bat
└── PROGRESS.md              # Evidence-backed implementation ledger
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md) · [ERD](docs/ERD.md) · [Database](docs/DATABASE.md)
- [API](docs/API.md) · [RBAC](docs/RBAC.md) · [Business rules](docs/BUSINESS_RULES.md)
- [Security](docs/SECURITY.md) · [Deployment](docs/DEPLOYMENT.md) · [Backup and recovery](docs/BACKUP_RESTORE.md)
- [Testing](docs/TESTING.md) · [Performance](docs/PERFORMANCE.md) · [Limitations](docs/LIMITATIONS.md)
- [English user manual](docs/USER_MANUAL_EN.md) · [Arabic user manual](docs/USER_MANUAL_AR.md)
- [Demo guide](docs/DEMO_GUIDE.md) · [Technical interview guide](docs/TECHNICAL_INTERVIEW.md)
- [Postman collection](docs/postman_collection.json)

## Roadmap

The remaining demonstration extensions are tracked transparently in [PROGRESS.md](PROGRESS.md), including:

- optional TOTP and recovery codes;
- physical multi-cell reservations for 40/45-foot containers;
- weighbridge records and printable EIR/gate-pass templates;
- credit notes, printable invoice/receipt PDFs, and spare-parts consumption;
- missed-event replay, notification preferences, and additional report formats;
- measured k6 capacity runs on documented hardware.

## Responsible use

Hazardous segregation, EDI, customs, weighbridge, reefer sensors, OCR/RFID, accounting, PDF generation, and hardware adapters remain simulations or interfaces until real specifications, credentials, devices, and formal acceptance tests are supplied. Application audit records are append-only through the API, but a privileged database administrator can still alter database state.

All names, organizations, vessel calls, container movements, payments, drivers, and operational records in the seed are fictional.

## License

PORTEX is open-source software licensed under the [MIT License](LICENSE).
