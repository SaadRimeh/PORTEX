# PORTEX technical interview — 110 questions and answers

## Product and terminal domain

1. **What is PORTEX?** A portfolio-grade, LAN-deployable demonstration container-terminal operating system, not a certified production TOS.
2. **Why separate a physical container from a container visit?** The same ISO box can visit repeatedly; voyage, cargo and lifecycle data belong to each visit.
3. **What is TEU?** A twenty-foot equivalent unit; a 20-foot box is normally 1 TEU and a 40-foot box 2 TEU.
4. **Why are operational and customs states separate?** A box can be physically in-yard while customs is pending; collapsing them creates invalid shortcuts.
5. **Why model multiple holds?** Customs approval must not erase financial, security, damage, documentation or operational restrictions.
6. **What distinguishes terminal storage from demurrage/detention?** PORTEX bills terminal storage; shipping-line demurrage/detention is a separate commercial concept.
7. **What does VGM mean?** Verified Gross Mass, stored separately from other weight readings.
8. **What is a vessel visit?** A voyage-specific call with ETA/ETD, actual times, berth and move counts.
9. **Why is berth compatibility checked?** Vessel LOA and draft must fit berth length and depth limits.
10. **Why is hazardous logic labeled simulation?** Real segregation requires certified rules, local regulation and terminal-specific engineering.

## Architecture and TypeScript

11. **Why a modular monolith?** It keeps transactions and deployment simple while preserving module boundaries suitable for later extraction.
12. **Where is the source of truth?** PostgreSQL; Redis is not authoritative operational storage.
13. **Why use Prisma directly in services?** Another generic repository layer would obscure useful queries without adding domain value.
14. **Why strict TypeScript?** It catches boundary mistakes, nullable state and inconsistent contracts before runtime.
15. **Why ESM?** It is Node's modern module system and aligns backend, Vite and current tooling.
16. **Why explicit `.ts` imports?** Node 24 type stripping and NodeNext resolution require deterministic file resolution.
17. **Why avoid TypeScript enums in runtime source?** Const objects/unions work with native type stripping and avoid transform-only syntax.
18. **Why Zod at the HTTP edge?** Static types disappear at runtime; Zod rejects malformed or mass-assigned input.
19. **Why an application error code?** Clients can react to stable semantics without parsing English messages.
20. **Why retain an error cause?** It preserves the diagnostic chain while exposing only a safe public message.

## Node and Express

21. **Why Express 5?** It provides a familiar modular HTTP boundary and modern async behavior with the requested stack.
22. **What does `asyncHandler` do?** It forwards rejected async route promises into centralized error middleware.
23. **Why cap JSON bodies?** It limits memory exhaustion and oversized-request abuse.
24. **Why disable `x-powered-by`?** It removes unnecessary framework disclosure.
25. **What does Helmet add?** Defensive response headers including the configured content security policy.
26. **Why generate request IDs?** They correlate response errors, logs, audit entries and operational history.
27. **Why use Pino?** It provides fast structured logs with child/request context and redaction.
28. **What is graceful shutdown?** Stop accepting requests, close sockets/server, then disconnect Prisma and Redis before exit.
29. **Why separate liveness/readiness?** A live process can be unready when PostgreSQL is unavailable; orchestration needs both signals.
30. **Why rate-limit auth separately?** Credential endpoints have a lower abuse threshold than ordinary authenticated reads.

## Authentication and authorization

31. **Why Argon2id?** It is a memory-hard password hash resistant to GPU cracking and side-channel tradeoffs.
32. **Why short access tokens?** A stolen bearer token has a limited lifetime.
33. **Where is the refresh token stored?** In a Strict, HttpOnly cookie; only its SHA-256 hash is stored in PostgreSQL.
34. **What is refresh rotation?** Every use revokes the old session and returns a new random token in the same family.
35. **How is refresh reuse handled?** Reuse of a revoked token revokes every still-active member of that family.
36. **What does logout-all do?** It revokes refresh sessions and increments the user's session version, invalidating existing JWTs.
37. **Why reload the principal per request?** Deactivation, role changes, memberships and session version take effect immediately.
38. **What is RBAC?** Permissions are assigned to roles, and users receive roles through database joins.
39. **Why is UI hiding insufficient?** Attackers can call APIs directly; every backend route and resource query must enforce access.
40. **How is agent isolation enforced?** Backend queries add `ownerOrganizationId IN authenticated memberships`; sockets join organization rooms.

## Database design

41. **Why use `Decimal` for money?** Binary floating point cannot represent many decimal amounts exactly.
42. **Why snapshot tariff data on invoice lines?** Later tariff changes must not rewrite historical charges.
43. **Why soft-delete selected masters?** Operational history may reference users, vessels or equipment that should no longer be active.
44. **Why append status history?** It provides who/when/why context without overwriting the prior state.
45. **Why index status and date pairs?** Operational queues commonly filter state and sort/range by time.
46. **What does a unique idempotency key guarantee?** One committed operation per client key even under retries.
47. **Why store UTC?** UTC avoids daylight-saving ambiguity; terminal timezone is applied at display/report boundaries.
48. **What does referential integrity prevent?** Orphaned visits, payments, movements and assignments.
49. **Why is audit separate from domain history?** Domain history explains state; audit spans security, result, request and before/after context.
50. **What can Prisma not express here?** PostgreSQL time-range exclusion constraints require raw migration SQL.

## Transactions and concurrency

51. **Why use Serializable for contested workflows?** It detects unsafe interleavings and produces a serial-equivalent result.
52. **Why also lock rows?** `FOR UPDATE` makes the contested object and destination explicit and blocks conflicting writers early.
53. **What is deterministic lock ordering?** Always lock the container/visit before the destination resource to reduce deadlocks.
54. **How is same-slot placement prevented?** Lock/revalidation plus the unique `yardSlotId` occupancy constraint.
55. **How is double equipment assignment prevented?** Lock equipment, verify state and active assignment, then update both in one transaction.
56. **How is overpayment prevented?** Lock invoice, recompute balance, reject amount greater than balance, then add payment and total atomically.
57. **How is duplicate gate-out prevented?** A unique idempotency key, lifecycle finality and transaction lock protect it.
58. **Why revalidate inside a transaction?** A preflight check can become stale before the write.
59. **What should happen on a serialization failure?** Retry a bounded number of times with jitter for safe idempotent operations.
60. **Why not use one global write lock?** It destroys throughput and creates an avoidable system-wide bottleneck.

## Container and yard rules

61. **How does ISO 6346 validation work?** Four letters and six serial digits are weighted by powers of two, modulo 11, with remainder 10 mapped to zero.
62. **Why require U/J/Z as equipment category?** ISO owner codes use the fourth character to identify freight container, detachable equipment or trailer.
63. **How are lifecycle transitions represented?** Category-specific ordered arrays expose only the immediate next state.
64. **Why no generic status PATCH?** It would let clients skip required operations and histories.
65. **What does slot recommendation do?** It filters hard constraints, then ranks category, power/hazard capability, distance and rehandle-related tier.
66. **Why return recommendation reasons?** Operators need explainability and remain responsible for confirmation.
67. **How is reefer placement protected?** Both block power and slot plug must be true.
68. **How is hazardous placement protected?** Both designated block and slot permission must be true; still only simulation.
69. **When is occupancy removed?** During atomic retrieval/gate-out, once, in the same transaction as the lifecycle change.
70. **What yard feature remains limited?** Logical footprints do not yet reserve multiple physical 20-foot cells for 40/45-foot boxes.

## Vessels, gate and customs

71. **How is an IMO check digit computed?** Multiply six digits by weights 7 through 2, sum and take modulo 10.
72. **How is berth overlap queried?** Existing start is before proposed end and existing end is after proposed start.
73. **Why add an exclusion constraint?** Two concurrent transactions can both see no overlap; PostgreSQL must reject the final collision.
74. **What are actual arrival/departure fields for?** They preserve observed operations separately from estimates.
75. **What gate-out checks are mandatory?** Valid lifecycle, customs approval, financial clearance and no active hold.
76. **Why minimize driver data?** Personal data should be limited to operational necessity and masked in broad views.
77. **What is a gate verification ID?** A random, non-sensitive reference suitable for a QR lookup without embedding personal data.
78. **Does customs approval release every hold?** No; each authority must release its own active hold.
79. **Why is weighbridge integration simulated?** No real device protocol, calibration or credential is supplied.
80. **Why record condition/seal at gate?** It preserves interchange evidence and helps identify exceptions.

## Finance, equipment and maintenance

81. **What invoice states exist?** Draft, issued, partially paid, paid and void.
82. **Why reject payment currency mismatch?** This version has no foreign-exchange conversion contract.
83. **Why prohibit deletion of payment history?** Financial traceability requires reversal/void records instead of disappearance.
84. **When does container financial clearance update?** When a linked invoice becomes fully paid.
85. **What equipment states exist?** Available, assigned, operating, idle, maintenance and out of service.
86. **What is MTBF?** Mean time between recorded failures; assumptions and event completeness must be documented.
87. **What is MTTR?** Mean time to repair based on recorded corrective downtime.
88. **Why can availability metrics be misleading?** Missing failure/downtime records bias the result upward.
89. **Why history for work orders?** It shows assignment/progress/finality without overwriting operational evidence.
90. **How is duplicate completion prevented?** Final statuses are checked while the work-order row is locked.

## Realtime and jobs

91. **Why use a transactional outbox?** Database change and event intent commit together, avoiding a commit-then-publish gap.
92. **When are socket events emitted?** After commit by the outbox dispatcher.
93. **Why include an event ID?** Clients can deduplicate retries and later support replay checkpoints.
94. **Why use Socket.IO rooms?** They scope delivery to user, role and organization authorization boundaries.
95. **Why a Redis Socket.IO adapter?** Multiple API instances can fan out room events consistently.
96. **What if Redis is unavailable at API start?** The API retains local Socket.IO capability; readiness/operations should alert on degraded infrastructure.
97. **What belongs in BullMQ?** Retryable or scheduled alerts/cleanup—not the authoritative transaction itself.
98. **Why should clients resync after reconnect?** Socket delivery is an optimization; PostgreSQL-backed REST is authoritative.
99. **How are event leaks prevented?** Authenticate handshake, derive rooms server-side, and never let clients select arbitrary organizations.
100. **What outbox improvement is needed at scale?** A dedicated claiming worker using `SKIP LOCKED`, retry backoff and dead-letter monitoring.

## Frontend, UX and localization

101. **Why TanStack Query?** It manages server state, caching, invalidation, loading and error lifecycle.
102. **Why Zustand?** It holds small client-only auth/UI state without coupling it to server caches.
103. **Why React Hook Form and Zod?** They provide efficient form state and shared declarative validation behavior.
104. **Why React Konva?** Canvas zoom/pan and many yard cells are practical while an accessible detail alternative remains DOM-based.
105. **How is RTL applied?** i18next changes the root `lang` and `dir`; CSS logical/RTL rules adapt layout.
106. **Why force container codes LTR in Arabic?** Operational identifiers must retain their canonical character order.
107. **Why show skeleton/loading/error/empty states?** Operators must distinguish waiting, failure and valid zero data.
108. **Why avoid decorative oversized cards?** Dense operational software benefits from restrained hierarchy and scanability.
109. **How does the UI enforce permissions?** It filters navigation for usability, while the API remains the actual security boundary.
110. **What is the next highest-value improvement?** Complete multi-cell yard geometry and dedicated specialist workflows, then prove them with PostgreSQL concurrency and Playwright tests.
