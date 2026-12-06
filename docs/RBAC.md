# RBAC and organization isolation

Permissions are database records joined through roles. Every protected route uses authentication and an explicit permission or authenticated-user scope. The `agent` role is additionally constrained by organization membership in backend queries; hiding a UI link is never the security boundary.

| Role | Primary authority |
|---|---|
| admin | users, settings and all demonstration modules; safety/business rules still apply |
| operations | operational oversight, authorized transitions, yard and work orders |
| yard | yard read/assign/relocate and assigned work |
| gate | appointments and gate-in/out |
| planner | vessels, visits, berths and operational planning |
| finance | tariffs, invoices and payments |
| auditor | read-only operational, finance and audit access |
| maintenance | equipment and maintenance work |
| customs | declarations, decisions and customs holds |
| agent | own-organization containers, schedules, invoices and reports |

Access-token TTL is short. Authentication reloads the active user, permissions, organizations and session version from PostgreSQL for each request, so deactivation and logout-all are immediate. Socket clients authenticate and join user, role and organization rooms only.
