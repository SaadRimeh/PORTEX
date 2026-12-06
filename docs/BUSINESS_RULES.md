# Business rules

- Container numbers must pass ISO 6346 structure and check-digit validation. Vessel IMO numbers must pass their check digit.
- Operational state is changed only through named operations and the category state machine. Customs, payment, damage and holds remain independent dimensions.
- Release and gate-out require customs `APPROVED`, payment `CLEARED`, and zero active holds. Customs approval never removes another authority's hold.
- Yard moves re-lock and revalidate the container and destination slot inside a Serializable transaction. Unavailable, reserved, restricted, undersized, overweight, unpowered reefer and incompatible hazardous slots are rejected.
- Berths reject time overlap and incompatible vessel length/draft. A PostgreSQL exclusion constraint is the final concurrency guard.
- Equipment with an active assignment or non-available state cannot be assigned again.
- Gate-in/out, invoice payments and work-order completion are duplicate protected. Retrieval removes occupancy once within gate-out.
- Invoice amounts are Decimal, capture line snapshots and cannot accept overpayment, payment after paid/void, or mismatched currency.
- Issued invoices, payments, histories and audit records have no normal delete API.
- Shipping agents can access only organizations in their authenticated membership list.

Hazardous rules and slot ranking are a demonstration only and require a terminal-specific certified safety design before real use.
