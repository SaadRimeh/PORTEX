# Testing

Commands:

- `npm run typecheck` — both strict TypeScript projects.
- `npm test` — backend Vitest and frontend component tests.
- `npm run build` — backend emit and Vite production bundle.
- `npm run compose:config` — Compose interpolation/structure (requires `.env`).
- `npx playwright test` — browser login/dashboard, RTL, and two-session realtime flows against the native stack at `http://localhost:5173` by default. Set `PORTEX_BASE_URL=http://localhost:8080` for Compose.
- `k6 run load-tests/portex.js` — configurable smoke/load scenario.

The PostgreSQL suite is deliberately opt-in so ordinary unit runs never modify a developer database. Run migrations and the deterministic seed against a disposable database, then set `RUN_DB_TESTS=true`, `APP_RUNTIME=test`, and `DATABASE_URL` before `npm run test:integration -w backend`. CI performs this setup automatically.

Backend coverage includes identifiers, password policy, state machines, production configuration, HTTP boundaries and realtime authorization. Seeded integration tests exercise all ten roles, refresh rotation/reuse, organization isolation, administrative activation/password reset/self-change with session revocation and audit, gate workflows, yard stack support/retrieval, payments, berth exclusion, equipment assignment and slot uniqueness. The payment test issues simultaneous requests and queries the resulting balance rather than relying only on HTTP codes.

On 2026-12-05 the isolated PostgreSQL 17 suite passed 10 tests and Playwright passed both login/dashboard and Arabic RTL tests. Docker-host persistence, backup/restore and k6 remain target-host checks; no load capacity is claimed.

The current run results are appended to `PROGRESS.md` after execution. A test file existing is not reported as passing until its command succeeds.

On 2026-12-06 the ordinary suite passed 19 backend tests and 2 frontend tests, with the database-only cases intentionally skipped in that command. The isolated PostgreSQL 17 cluster was then started on port 55432, the initial migration and deterministic seed completed against a new `portex_test` database, and all 11 integration tests passed, including account administration/self-change and berth workflows. The strict typecheck, zero-warning lint and production build passed. Docker Desktop is installed, but its engine was stopped during the check.

The native Windows launcher was also verified through a complete start, authenticated login, duplicate-start check, clean stop and persistent restart. Playwright then passed all 3 browser tests with Microsoft Edge, including authorized realtime propagation between two isolated authenticated browser contexts. A native custom-format backup was restored into an isolated temporary database and verified at 10 users, 1,502 containers and 300 invoices before the temporary database was removed.
