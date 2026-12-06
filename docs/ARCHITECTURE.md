# Architecture

PORTEX is a modular monolith. Express route modules provide application boundaries; business invariants live in services; Prisma is used directly where another repository abstraction would add no value. PostgreSQL is the source of truth. Important committed changes create `OutboxEvent` rows inside the same transaction. The dispatcher emits those events through authenticated Socket.IO rooms and marks them processed.

```mermaid
flowchart TB
  subgraph Presentation
    React[React + Router + Query + Table]
    Konva[React Konva yard]
  end
  subgraph API
    MW[Security, request ID, auth, RBAC, validation]
    Modules[Domain route/service modules]
    WS[Socket.IO]
  end
  subgraph Infrastructure
    DB[(PostgreSQL)]
    Cache[(Redis)]
    Queue[BullMQ worker]
    Files[(Local document volume)]
  end
  React --> MW --> Modules --> DB
  Konva --> MW
  Modules --> Files
  Modules --> Cache
  Queue --> Cache
  Queue --> DB
  DB --> WS --> React
```

## Request path

1. Nginx terminates LAN HTTP/optional operator-provided TLS and proxies `/api` and `/socket.io`.
2. Express attaches a request ID, applies security headers, CORS, body limits and rate limits.
3. JWT authentication reloads the database principal so deactivated users and session-version revocation take effect immediately.
4. Permission middleware and organization-scoped queries protect resources.
5. Zod accepts only declared fields. Service transactions lock relevant rows, revalidate rules, write history/audit/outbox, then commit.
6. Responses use `{data}` or `{error:{code,message,details?,requestId}}`.

## Authentication sequence

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  participant D as PostgreSQL
  B->>A: username + password
  A->>D: user, roles, attempts
  A->>A: Argon2id verify
  A->>D: create hashed refresh session
  A-->>B: short JWT + HttpOnly refresh cookie
  B->>A: Bearer JWT
  A->>D: reload active principal/version
  A-->>B: authorized resource
  B->>A: refresh cookie
  A->>D: revoke old token, create replacement
  A-->>B: rotated cookie + JWT
```

## Deployment

```mermaid
flowchart LR
  LAN[Terminal LAN] --> FW[Host firewall :8080]
  FW --> N[Nginx]
  N --> FE[Frontend nginx]
  N --> BE[Backend]
  BE --> PG[(PostgreSQL volume)]
  BE --> RD[(Redis AOF volume)]
  WK[Worker] --> PG
  WK --> RD
  BE --> UP[(Upload volume)]
```

Scale beyond one host requires shared document storage, database HA/replication, Redis HA, tested migrations, a load balancer, centralized observability and an explicit recovery design.
