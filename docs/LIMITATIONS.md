# Limitations

- PORTEX is a demonstration and has not been certified for terminal safety, dangerous-goods segregation, customs, accounting, payment, vessel stability/stowage, personal-data regulation, or any maritime standard.
- EDI, OCR, RFID, customs, shipping-line, weighbridge, reefer sensor, accounting and equipment integrations need real specifications/credentials and acceptance tests. No real connection is claimed.
- Yard logical slots enforce supported tiers and top-access retrieval, but 40/45-foot containers do not yet reserve multiple physical 20-foot ground cells.
- Document upload/storage APIs, Arabic-shaped PDF invoice/report generation, TOTP/recovery codes, credit notes, spare-part transactions, advanced EDI preview, missed-event replay, admin notification preferences, full reporting exports and printable EIR/pass templates remain incomplete.
- The UI has working core dashboards, container registration, yard inspection, user administration, profile security, vessel registry/call planning and berth Gantt editing; manifest/stowage and specialized gate, customs, finance, maintenance and work-board workflows still need dedicated screens.
- Application audit records have no edit/delete API but are not tamper-proof against privileged database access.
- Compose is single-host. Browser login/RTL, two-session realtime, native backup restoration and isolated PostgreSQL concurrency invariants were exercised locally; optional Docker persistence restart and 50–1,000-user k6 runs still require target-host execution before claims are made.
- The demo seed volume meets the specified primary counts but does not yet seed every requested historical sub-record (500+ movements, inspection/notification/audit distribution).
- Arabic dictionaries cover the implemented interface, not every future report or server-provided message.
