# Security model

PORTEX uses Argon2id password hashes, short-lived signed JWTs, random rotating refresh tokens stored only as SHA-256 hashes, strict HttpOnly cookies, family revocation on reuse, login attempt records, temporary lockout and logout-all session versioning. Production secrets come only from validated environment variables.

Controls include Helmet/CSP, restricted CORS, Nginx and Express rate limits, small body limits, Zod allowlists, Prisma parameterization, randomized verification IDs, RBAC, organization-scoped queries, authenticated socket rooms, request IDs, structured redacted logs, and no public database/Redis port.

Threat mapping:

- SQL injection: Prisma and tagged parameterized raw SQL.
- XSS: React output encoding and CSP; never render arbitrary HTML.
- CSRF: refresh cookie is SameSite=Strict and state-changing APIs require bearer JWT. If cross-site deployment is introduced, add an explicit CSRF token.
- IDOR: permission plus organization conditions are in database queries.
- Brute force: endpoint rate limit, failed count and temporary lock.
- Session fixation/replay: new refresh token family at login, rotation, hash storage and reuse-family revocation.
- Mass assignment: Zod payload schemas and explicit Prisma data.
- Sensitive logging: Pino redacts authorization/cookies/token/password; driver output minimizes contact data.

Application audit is not cryptographically tamper-evident against a privileged database administrator. Add external append-only/WORM export and signing where that threat matters. Arrange an independent penetration test before non-demonstration use.
