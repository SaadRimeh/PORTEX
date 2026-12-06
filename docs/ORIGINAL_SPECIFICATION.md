PORTEX — COMPLETE MASTER IMPLEMENTATION PROMPT

Act as a senior full-stack engineer, software architect, PostgreSQL architect, DevOps engineer, cybersecurity engineer, QA engineer, UI/UX designer and container terminal operations specialist. Build PORTEX, an enterprise-oriented Terminal Operating System (TOS) for a fictional maritime container terminal. Deliver actual working source code, not a plan, snippets, static dashboard or mock API. This is a portfolio and technical demonstration system, not a certified production terminal system. Never claim regulatory compliance or real external integration without evidence.

1. EXECUTION RULES
Inspect the workspace first. Preserve existing Git history and unrelated files; never fabricate commit dates. Create PROGRESS.md with phased tasks and acceptance criteria. Implement actual files independently; do not require the user to write code. Ask only for genuinely blocking requirements. No fake buttons, core TODOs, hardcoded dashboard statistics or mock responses for implemented modules. All operational data must persist in PostgreSQL. Validate frontend and backend input, enforce backend permissions, handle errors, use strict TypeScript, modular code, meaningful names and appropriate SOLID principles. Run builds and tests after each phase, fix errors, report actual results and limitations. If context limits arise, update PROGRESS.md and resume from the next incomplete task. Do not stop after planning, schema or UI.

2. STACK
Backend: Node.js LTS, TypeScript, Express, PostgreSQL, Prisma, Socket.IO, Redis, BullMQ, Zod, JWT access tokens, rotating refresh tokens, Argon2id or bcrypt, Helmet, CORS, rate limiting, Pino, Swagger/OpenAPI, Vitest, Supertest.
Frontend: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query and Table, React Router, Zustand, React Hook Form, Zod, Recharts, Lucide React, i18next, Socket.IO Client, Framer Motion, React Konva.
Infrastructure: Docker, Docker Compose, Nginx, persistent volumes, GitHub Actions, k6, Playwright. Use compatible stable dependencies and lockfiles. No Firebase, Supabase, Clerk, external auth, mandatory cloud services or external AI APIs. Normal operation must work offline on a LAN.

3. ARCHITECTURE AND FILE STRUCTURE
Modular monolith with REST APIs and Socket.IO notifications. Separate presentation, application, domain, persistence and infrastructure where useful; avoid unnecessary abstraction over Prisma.
PORTEX/
  backend/prisma/{schema.prisma,migrations/,seed.ts}
  backend/src/{config/,modules/,middlewares/,common/,infrastructure/,sockets/,jobs/,utils/,app.ts,server.ts}
  backend/tests/{unit/,integration/}
  backend/{Dockerfile,package.json}
  frontend/src/{api/,assets/,components/,features/,layouts/,pages/,hooks/,stores/,routes/,locales/,types/,utils/,App.tsx}
  frontend/{tests/,Dockerfile,package.json}
  infrastructure/{nginx/,backup/,monitoring/}
  load-tests/; e2e/; docs/; scripts/; .github/workflows/
  docker-compose.yml; .env.example; START.bat; START.sh; STOP.bat; README.md; CHANGELOG.md; PROGRESS.md; .gitignore
Backend modules: auth, users, roles, permissions, organizations, containers, vessels, vessel-visits, berths, yard, gate, trucks, customs, equipment, maintenance, work-orders, shipping-lines, finance, reports, notifications, audit, dashboard. Each module has routes, controllers, services, validation, types and repositories where useful.

4. TEN DEFAULT ROLES
admin (Super Administrator): manage users, activation, password resets, roles, permissions, settings, backups, health, yard configuration, tariffs and notification rules. Cannot bypass critical safety rules.
operations (Operations Manager): operational KPIs, vessel/yard/gate monitoring, work order assignment, authorized exceptions, operational holds, equipment availability, delays and reports.
yard (Yard Operator): interactive map, slot assignment, relocation, movement confirmation, capacity, blocked containers, reefer/hazardous locations and assigned work orders.
gate (Gate Operator): truck arrivals, driver/vehicle checks, appointments, gate-in/out, seals, damage, weights, gate passes and release eligibility.
planner (Vessel Planner): vessels, visits, ETA/ETD, berth assignment/conflicts, manifests, discharge/loading plans, crane work orders, progress and actual arrival/departure.
finance (Finance Officer): tariffs, invoices, storage/handling fees, payments, receipts, balances, reports, authorized adjustments and credit notes.
auditor (Auditor): read-only authorized operational, financial, security, movement and audit records; exports; no modifications.
maintenance (Maintenance Officer): equipment, preventive/corrective maintenance, failures, downtime, spare parts, availability, history and KPIs.
customs (Customs Officer): declarations, simulated documents, inspections, customs holds, approvals/rejections and history. Internal simulation only.
agent (Shipping Agent): own organization records, expected containers, manifests, shipping documents, delivery orders, tracking, vessel schedules, invoices, release requests and notifications. Strict organization isolation.

5. AUTHENTICATION AND AUTHORIZATION
Username/password, secure hashing, short-lived JWT access tokens, rotating refresh tokens in HttpOnly cookies, revocation, logout/all devices, password change/reset, account activation, failed login tracking, temporary lockout, rate limiting, expiry, login history, optional TOTP with secure recovery codes. Database-backed RBAC and resource/organization authorization. Enforce permissions on every API and socket, not just UI. Protect IDOR. Granular permissions include container.read/create/update/move/release, yard.read/assign/relocate, vessel.create/plan, berth.assign, gate.in/out, customs.inspect/approve/hold, invoice.create/pay, equipment.manage, maintenance.create, audit.read, user.manage, settings.manage.

6. CONTAINERS
Import, export, transshipment, empty/full; dry, reefer, hazardous, tank, open-top, flat-rack, out-of-gauge; 20/40/45 ft, standard/high-cube. Fields: container number, ISO size/type, category, size/height, shipping line/agent, vessel visit/voyage, bill of lading, booking, seal, gross/tare/VGM, cargo description, origin/destination, arrival/discharge/storage/release/departure dates, yard position, customs/financial/operational/damage statuses, holds, reefer requirements, hazardous classification, documents. CRUD with authorization, search, filters, sorting, pagination, detail, movement timeline, status history, document management, CSV import/export and duplicate detection. ISO 6346 structure and check digit validation with tests. Separate physical Container from ContainerVisit to support repeat historical visits.

7. LIFECYCLES
Import: EXPECTED -> ARRIVED -> DISCHARGED -> IN_YARD -> RELEASED -> GATE_OUT.
Export: BOOKED -> GATE_IN -> IN_YARD -> READY_TO_LOAD -> LOADED -> DEPARTED.
Transshipment: EXPECTED -> ARRIVED -> DISCHARGED -> IN_YARD -> READY_TO_LOAD -> LOADED -> DEPARTED.
Explicit backend state machines; reject invalid transitions and arbitrary generic status edits. Separate operational, customs, payment, damage and hold states. Record previous/new state, user, time, reason, operation and correlation ID. Model retrieval/staging explicitly so gate-out does not incorrectly free a slot twice.

8. YARD MANAGEMENT
Terminal/zone/block/bay/row/tier/slot; example A-03-02-04. Configurable blocks: A import, B export, C reefer, D hazardous, E empty, F transshipment. Interactive 2D React Konva map, optional isometric, zoom/pan, block/bay/tier selection, detail panel, search/highlight, occupancy heatmap, available/reserved/restricted slots, movement animation, real-time updates, drag/drop with confirmation and accessible form alternative; color legend. Prevent duplicate occupancy/overlap, invalid dimensions, unsupported stacks, excess stack height/weight, missing reefer power, hazardous restrictions, restricted blocks, blocked retrieval, unavailable/reserved slots, incompatible equipment. Reserve all positions atomically. 40 ft occupies two compatible 20 ft positions; 45 ft only explicitly compatible slots. Configurable numbering/layout. Hazardous segregation is a simulation, not certified safety logic. Deterministic slot recommendations ranked with explanations using capacity, size, cargo, weight, destination, pickup/loading dates, reefer/hazardous restrictions, distance, rehandles and stack configuration. Require operator confirmation.

9. VESSELS AND BERTHS
Vessel name, IMO (validate check digit), MMSI, call sign, flag, type, LOA, beam, draft, TEU, shipping line. Separate vessel visits: voyage, ETA/ETD, actual arrival/departure, berth, status, expected import/export/transshipment, planned/completed operations. Interactive Gantt berth schedule, availability, length/draft compatibility, buffers, delays, utilization, transactionally prevent overlapping reservations. Discharge/loading manifests, plans, crane assignments, work orders, progress, moves/hour, delays, turnaround. Optional simplified vessel bay/row/tier visualization; not certified stability/stowage planning.

10. TRUCK AND GATE
Truck plate/company/trailer, driver name/ID/license/contact, vehicle status; minimize and protect personal data. Appointments: time windows, approvals/cancellation, capacity, early/late/no-show, queues. Gate-in: identify truck, verify appointment/driver/container eligibility, seal/damage/weight, create transaction, update state, yard work order, receipt. Gate-out: identify truck/container, verify delivery authorization, customs/financial clearance, no blocking holds, retrieval, seal/condition/weight, complete transaction, update state, gate pass. Atomic operations, idempotency, duplicate prevention. Printable EIR and gate passes with non-sensitive QR verification IDs. Simulated weighbridge adapter: gross/tare/net, timestamp, operator/device ID; label simulation.

11. CUSTOMS AND HOLDS
Statuses NOT_SUBMITTED, PENDING, INSPECTION_REQUIRED, UNDER_INSPECTION, APPROVED, REJECTED. Declaration reference, documents, inspection scheduling/notes/results, approval time, rejection reason, officer, history. Multiple simultaneous holds: customs, financial, operational, security, damage, documentation. Record reason, creator/time, release authority, releaser/time, status. Only authorized roles remove specific holds. Blocking holds prevent gate-out; customs approval never overrides other restrictions. No actual governmental integration claim.

12. EQUIPMENT
STS, RTG, RMG, reach stackers, terminal tractors, forklifts, empty handlers, weighbridges. Code/name/type/manufacturer/model/serial/rated capacity/location/operator/operating hours/availability/maintenance status. States AVAILABLE, ASSIGNED, OPERATING, IDLE, MAINTENANCE, OUT_OF_SERVICE. Registration, assignments, utilization, history, monitoring, work orders, failures, operating hours. Prevent incompatible or double assignments.

13. MAINTENANCE
Preventive, corrective, emergency maintenance, inspections, service history, spare parts inventory/consumption, work orders, costs, downtime. States OPEN, ASSIGNED, IN_PROGRESS, COMPLETED, CANCELLED. Calendar, upcoming/overdue alerts, reports, MTBF, MTTR, availability calculated from recorded events with documented assumptions.

14. WORK ORDERS
Discharge, loading, yard placement/relocation/retrieval, gate delivery, customs inspection, equipment maintenance. Unique reference, type, priority, container, source/destination, assigned employee/equipment, creation/planned start/actual start/completion, status, notes. PENDING, ASSIGNED, IN_PROGRESS, COMPLETED, FAILED, CANCELLED. Prevent invalid assignments and duplicate completion. Authorized confirmation of critical moves and full history.

15. SHIPPING LINES AND AGENTS
Shipping lines/organizations, agent accounts and memberships, contacts, vessels, bookings, bills of lading, delivery orders, manifests, tracking, organization-specific reports. Enforce isolation in backend queries and sockets.

16. FINANCE
Configurable fictional tariffs: handling, storage, reefer electricity, gate, inspection, extra services, discounts, taxes, free days, progressive tiers, currencies. Distinguish terminal storage from shipping-line demurrage/detention. Invoices/line items, partial/full payments, balances, receipts, credit notes, authorized adjustments/voids, clearance, revenue reports. States DRAFT, ISSUED, PARTIALLY_PAID, PAID, VOID. Decimal/Numeric monetary values, no floating point; tariff snapshots, immutable historical amounts, no permanent deletion of issued invoices/payments, idempotent transactional payments. Printable PDF invoices/receipts.

17. DASHBOARDS
Actual database KPIs: containers in terminal, occupied TEU, occupancy %, available capacity, import/export/transshipment/empty counts, berthed vessels, expected arrivals, truck queue, daily gate-in/out/moves, average truck turnaround, dwell time, vessel turnaround, equipment availability, active work orders, pending inspections, holds, outstanding invoices, daily/monthly revenue. Charts: throughput, category split, block occupancy, hourly gate activity, vessel arrivals, equipment utilization, downtime, revenue, dwell distribution, work order completion. Date filters, role-specific dashboards, empty states. Document KPI definitions and denominator choices.

18. REAL-TIME
Authenticated Socket.IO; rooms by user, role, organization, authorized area. Events container.created/updated/moved/released, yard.updated, vessel.arrived/updated, berth.updated, gate.transaction.completed, customs.status.changed, equipment.status.changed, maintenance.created, invoice.paid, workorder.updated, notification.created. Emit after commit; transactional outbox for important events, Redis adapter for multiple instances, reconnect, deduplication, missed events, cache invalidation and resync. PostgreSQL is source of truth. Never leak unauthorized data.

19. NOTIFICATIONS
Persistent notifications for vessel arrival/delay, yard capacity, holds, customs decisions, equipment failure, maintenance due, truck arrival, work orders, outstanding payments, reefer alerts. Read/unread, preferences, severity, history, role-specific delivery, real-time, deduplication. BullMQ scheduled/retryable jobs; no required external email/SMS.

20. REEFER MONITORING
Required/current/min/max temperature, power status, last measurement, assigned slot, alert history, charts, thresholds, power interruption, manual inspections, simulated sensor readings and adapter interface. Label simulated data.

21. DATABASE
Normalized Prisma/PostgreSQL entities: User, Role, Permission, UserRole, RolePermission, RefreshSession, LoginAttempt, Organization, OrganizationMembership, ShippingLine, ShippingAgent, Vessel, VesselVisit, Berth, BerthReservation, Manifest, ManifestItem, Container, ContainerVisit, ContainerMovement, ContainerStatusHistory, ContainerDocument, ContainerHold, YardZone, YardBlock, YardBay, YardSlot, YardOccupancy, YardReservation, Truck, Driver, TruckAppointment, GateTransaction, WeightRecord, CustomsDeclaration, CustomsInspection, CustomsStatusHistory, Equipment, EquipmentAssignment, EquipmentStatusHistory, MaintenanceRequest, MaintenanceWorkOrder, SparePart, SparePartTransaction, OperationalWorkOrder, WorkOrderHistory, ReeferReading, Tariff, TariffRule, Invoice, InvoiceItem, Payment, CreditNote, Notification, AuditLog, SystemSetting, IdempotencyRecord, OutboxEvent. Adapt names/relationships as necessary. PK/FK, unique/composite/check constraints, indexes, referential integrity, timestamps, appropriate soft deletion. SQL migrations for constraints Prisma cannot express. UTC storage, configurable terminal timezone. Complete ERD and index documentation.

22. TRANSACTIONS AND CONCURRENCY
Atomic slot assignment, relocation/retrieval, gate-in/out, berth reservations, equipment assignment, invoice payment, customs release, work order completion. Prisma interactive transactions, row locks, isolation levels, uniqueness, optimistic concurrency where appropriate, deterministic lock ordering, retry serialization/deadlock errors, idempotency, parameterized raw SQL. No global write lock. Prevent concurrent same-slot assignments, same-container moves, double equipment assignments, duplicate payments/gate-out, overlapping berths, clearance changes during gate-out and obstructed stack races. Revalidate inside transactions. Concurrent integration tests verify invariants.

23. API
Versioned /api/v1 routes for auth, users, roles, permissions, organizations, shipping-lines, containers, container-visits, container-movements, container-holds, vessels, vessel-visits, berths, yard, trucks, drivers, appointments, gate, customs, equipment, maintenance, work-orders, tariffs, invoices, payments, reports, dashboard, notifications, audit, settings, health. Explicit operations: POST /containers/:id/discharge, /assign-slot, /relocate, /request-release, /release; POST /gate/in, /gate/out, /customs/:id/approve, /reject, /invoices/:id/payments, /work-orders/:id/complete. Consistent responses/errors, pagination/filter/sort/search, request IDs, correct HTTP codes, centralized errors, Swagger examples and Postman collection.

24. AUDIT
Append-only application audit logs: user ID, username/role snapshot, action, entity type/ID, previous/new values, timestamp, IP, request ID, result, reason. Never log passwords/tokens/secrets. No standard edit/delete APIs. Record login outcomes, permission changes, moves, customs, holds, finance, equipment, maintenance, gate and settings. Filter/export viewer; document limits of application-level tamper protection.

25. SECURITY
OWASP-oriented protections: SQL injection, XSS, CSRF, IDOR, broken access control, brute force, mass assignment, session fixation, unsafe uploads, path traversal, sensitive exposure, oversized requests, unauthorized sockets. Input validation, output encoding, secure headers/CSP, configurable HTTPS, restricted CORS, secure cookies, rate limits, upload type/size checks, randomized filenames, authorized downloads, env validation, no hardcoded production secrets, no secrets in frontend, least-privilege DB accounts. Separate dev/demo/prod; never seed demo users in production.

26. UI/UX
PORTEX — Terminal Operating System. Enterprise maritime operations interface, restrained professional style. Colors: navy #0B172A, secondary #14243D, blue #2563EB, cyan #06B6D4, green #16A34A, amber #F59E0B, red #DC2626, light #F4F7FB, dark #080F1C. Avoid excessive gradients/oversized cards. Collapsible sidebar, top navigation, global search, notifications, profile, language/theme switchers, breadcrumbs, connection and real-time indicators. Pages: login, dashboards/control center, containers/details/history, yard map/configuration, vessels/details/visits, berth schedule, gate center, truck queue/appointments, customs/inspections, equipment/details, maintenance calendar, work order board, shipping lines, agent portal, invoices/payments, reports, audit, users, roles, settings, health, profile. Desktop-first, responsive tablet/mobile monitoring, keyboard accessibility, contrast, skeletons, empty/error states, confirmations, toasts, validation, advanced tables, column visibility, sorting, pagination, filters, exports. Every action functional.

27. ARABIC AND ENGLISH
Complete dictionaries, RTL/LTR layouts, sidebar/table/form direction, localized dates/numbers/currency/errors/notifications/reports. Locally hosted Arabic/Latin fonts, no external font requests. Preserve LTR for container numbers and codes within Arabic. Arabic PDFs must shape text and handle RTL correctly.

28. REPORTING
Daily/monthly operations, throughput, import/export/transshipment, occupancy, dwell time, vessel turnaround, berth utilization, gate transactions, truck turnaround, equipment utilization/downtime, maintenance costs, customs, holds, revenue, balances, user activity, audit. Date filters, CSV/Excel/PDF and print views. Backend authorization, CSV formula injection protection.

29. EDI AND INTEGRATIONS
Document limited demonstration parser/importer for selected BAPLIE (bayplan), COPRAR (loading/discharge orders), COARRI (reports), CODECO (gate reports). Validation, preview, errors, deduplication. Do not claim full EDIFACT compliance. Adapter interfaces for customs, shipping lines, OCR, RFID, weighbridge, reefer sensors, accounting, equipment. Clearly labeled simulations where real hardware/specs/credentials unavailable.

30. LOCAL DEPLOYMENT
Employee browsers -> LAN -> Nginx -> backend -> PostgreSQL/Redis. No internet/CDN/cloud dependency during normal operation; local document storage, persistent volumes, configurable IP/port, DNS, optional admin-provided HTTPS certificates, firewall/LAN instructions. Do not expose DB or Redis publicly.

31. DOCKER AND DEVOPS
Multi-stage Dockerfiles, non-root where practical. Compose frontend, backend, PostgreSQL, Redis, Nginx, worker. Health checks, persistent volumes, restart policies, env config, internal networks, dependencies, graceful shutdown, migrations, optional demo seed. START.bat, START.sh, STOP.bat, backup/restore scripts, development commands. Useful errors, never automatically delete volumes, explicitly confirmed demo reset only. Document http://localhost:8080.

32. BACKUP AND RECOVERY
pg_dump/restore, document backups, retention, verification, logs, scheduled support. Document recovery procedures, RPO/RTO, single-server limits, future replication/HA. Test restore; no unverified zero-downtime claims.

33. LOGGING AND MONITORING
Structured logs with request ID, method, route, status, latency, errors, job status, DB/Redis connectivity. /health/live and /health/ready. Metrics: requests, latency, errors, DB pool, sockets, queues, failed jobs, memory. Admin-only health dashboard; no secrets in public health endpoints.

34. TESTING
Unit: ISO 6346, IMO, transitions, slot/dimension/stack rules, recommendation, tariffs/balances, customs/holds, permissions, KPIs. Integration with dedicated PostgreSQL: auth/logout/rotation, unauthorized access, organization isolation, containers, vessel visits, berth conflicts, discharge, yard assignment/relocation, customs, holds, invoices/partial/full payments, gate-in/out, equipment, maintenance, audit. Concurrency: slots, moves, equipment, payments, gate-out, berths; verify consistency. Playwright E2E: import/export/transshipment, customs, finance, truck gate-out, maintenance, RBAC, Arabic RTL, two-session real-time. k6 scenarios 50/100/250/500/1000 concurrent users: search, dashboard, yard queries, moves, gate, reservations. Measure RPS, average/P95/P99 latency, errors, throughput and resources. Define targets and report actual measured results; never claim untested capacity.

35. DEMO SEED
Deterministic fictional data: 10 accounts, 5 organizations, 8 shipping lines, 15 vessels, 30 visits, 6 berths, 6 blocks, 1500 container visits, 500+ historical moves as needed, 100 trucks/drivers, 60 equipment, 50 maintenance records, 200 work orders, 300 invoices, 200 payments, customs/inspections/holds/notifications/audit. Valid ISO numbers and consistent lifecycles, no impossible stacks/overlap. Scenarios: awaiting discharge, in yard, pending customs, unpaid, ready pickup, exports awaiting loading, equipment maintenance, delayed vessels, truck queues. Usernames admin, operations, yard, gate, planner, finance, auditor, maintenance, customs, agent. Demo-only password PortexDemo2026!; production requires unique secure credentials.

36. END-TO-END DEMO
Agent submits import manifest; planner registers visit/reserves berth; record arrival; operations creates discharge orders; assign equipment; confirm discharge; yard receives order/recommends slot/confirms placement; customs schedules and records inspection/approval; finance invoices and records payment; agent requests release; authorized employee approves; truck appointment/arrival; yard retrieval; gate verifies requirements and completes gate-out; capacity and dashboards update live; auditor reviews full history. Every step must work through actual UI/API.

37. DOCUMENTATION
Create docs/ARCHITECTURE.md, DATABASE.md, ERD.md, API.md, RBAC.md, BUSINESS_RULES.md, CONTAINER_LIFECYCLE.md, YARD_MANAGEMENT.md, SECURITY.md, DEPLOYMENT.md, LOCAL_NETWORK.md, BACKUP_RESTORE.md, TESTING.md, PERFORMANCE.md, DEMO_GUIDE.md, USER_MANUAL_EN.md, USER_MANUAL_AR.md, TECHNICAL_INTERVIEW.md, LIMITATIONS.md. Mermaid diagrams for architecture, ERD, three lifecycles, gate-in/out, authentication, yard movement, real-time, deployment. README overview/features/stack/architecture/install/Docker/demo credentials/env/API/testing/screenshots after execution/limitations. Interview guide: 100+ Q&A based on actual source, terminal operations, Node/Express/React/TS/PostgreSQL/Prisma, transactions/concurrency/indexing, RBAC/auth/security, Socket.IO/Redis/Docker/networking/testing/scalability/system design/tradeoffs. Do not describe unimplemented features as implemented.

38. GIT AND CI
Initialize Git only if needed, preserve history, no fake dates. Ignore node_modules, builds, env secrets, dumps, private uploads, temp/test artifacts. GitHub Actions install/typecheck/lint/unit/integration/frontend and backend builds/Docker validation. Do not push without explicit authorization.

39. PHASES
1 Foundation: workspace, TypeScript, Docker, PostgreSQL, Prisma, Redis, frontend/backend, validation/errors.
2 Auth/RBAC: schema, users, roles, permissions, sessions, protected routes/layouts.
3 Core operations: containers, visits, vessels, berths, lifecycles, yard, transactional moves.
4 Gate/customs: trucks, drivers, appointments, gate-in/out, declarations, inspections, holds/release.
5 Finance/equipment: tariffs, invoices, payments, equipment, maintenance, work orders.
6 Advanced: interactive yard, real-time, notifications, reports, reefer, adapters, bilingual UI.
7 QA: unit/integration/concurrency/E2E/security/load tests and fixes.
8 Delivery: documentation, seed, startup/backup scripts, diagrams, interview guide, verification, packaging.
Update PROGRESS.md after each phase.

40. ACCEPTANCE CRITERIA
Verify all ten roles authenticate; backend RBAC and organization isolation; valid container numbers; import/export/transshipment; accurate yard map; no duplicate slots/invalid stacks/berth conflicts/equipment double assignment; customs and financial restrictions enforced; no duplicate payments; gate-in/out; work orders and maintenance; real DB dashboards; multi-browser real-time; audit; Arabic/English; Docker startup; persistence across restart; backup/restore; frontend/backend builds; TypeScript checks; automated tests; documented limitations; no fake core actions. Record evidence and distinguish untested or incomplete items.

41. FINAL DELIVERY
Complete source, frontend/backend, Prisma schema/migrations/seed, Compose, install scripts, automated and load tests, OpenAPI/Postman, architecture/ERD, Arabic/English manuals, interview guide, backup/restore, security docs, README, actual test results and limitations. ZIP excluding node_modules, secrets and unnecessary outputs. Report actual source file/module/table/endpoint/test counts, passed/failed tests, build status, installation commands, demo credentials and remaining limitations. Calculate metrics; never invent them.

42. START NOW
Inspect workspace, create plan and PROGRESS.md, then implement files and run development phases. Prioritize secure working operational workflows over decorative features. Use labeled simulation adapters for unavailable integrations. Make reasonable decisions independently. Deliver a maintainable, demonstrable, locally deployable TOS.

CONTINUATION PROMPT (for a new AI session):
Continue developing PORTEX from the current workspace. Read PROGRESS.md, README.md, existing source code, schema, migrations and documentation. Identify completed/incomplete tasks. Do not recreate working modules. Continue the next incomplete phase, run builds/tests, fix errors and update PROGRESS.md. Modify actual files until acceptance criteria are satisfied. Do not provide only explanations. Report any blockers and actual verification results.
