# Database and indexes

The Prisma schema uses normalized operational records, UTC timestamps and `Decimal/Numeric` for weights and money. Physical `Container` is separate from `ContainerVisit`, so a box can return across voyages without overwriting history. Lifecycle histories, movements, holds, payments and audits are additive records. Issued finance data has no delete API.

Key uniqueness and indexes:

- `Container.number`, `Vessel.imoNumber`, berth/equipment/user/role codes and finance references are unique.
- One active `YardOccupancy` owns a yard slot and container visit.
- Gate and payment idempotency keys are unique.
- Refresh hashes are unique; user/family and expiry are indexed.
- Container status/category, customs/payment state, vessel ETA/ETD, berth/time, active holds, notifications and audit/entity/time have supporting indexes.
- Transactions use `FOR UPDATE` on the container, complete source/destination stack, berth, equipment or invoice rows and Serializable isolation for contested workflows.

The application orders stack locks deterministically after locking the container visit. PostgreSQL unique constraints remain the final race-condition guard. The initial SQL migration adds the berth time exclusion constraint and one-active-equipment-assignment partial unique index that Prisma cannot model.

Database administrators should monitor slow queries with `pg_stat_statements`, inspect actual plans before adding indexes, vacuum/analyze normally, and size the connection pool per backend replicas rather than per user.
