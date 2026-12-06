# End-to-end demonstration

1. Sign in as `agent`; register a valid ISO container for the agent organization and review schedules/invoices.
2. Sign in as `planner`; register vessel/visit and reserve a compatible berth with no overlap.
3. As `operations`, advance arrival/discharge through explicit operations and create work orders.
4. As `yard`, request ranked slots, inspect explanations, confirm placement and observe the live map.
5. As `customs`, submit/schedule/decide a declaration and show that other holds remain active.
6. As `finance`, issue an invoice and record partial/full idempotent payments.
7. As operations, release only after customs, financial and hold checks.
8. As `gate`, select appointment/truck/driver and complete idempotent gate-out; occupancy is retrieved and dashboard changes.
9. As `maintenance`, assign available equipment, create maintenance and complete work.
10. As `auditor`, review histories and audit records without mutation controls.

Use two browsers to demonstrate authorized Socket.IO changes. Integrations and reefer readings are simulated and must be described as such.
