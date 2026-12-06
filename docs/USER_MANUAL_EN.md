# PORTEX user manual (English)

## Sign in and navigation

Open the terminal URL, enter your assigned username/password, and select **Sign in**. Navigation contains only modules granted to your role. The header shows real-time connection, notifications, language/theme, profile and sign out. Never share credentials. Sign out on shared workstations.

## Containers and yard

Use **Containers** to search/filter active visits and inspect operational, customs, payment, hold and yard state. **Register container** validates ISO 6346. Status is not editable directly; use the authorized named operation. In **Yard map**, choose a block, search/highlight a container, zoom/pan and select a slot. Request recommendations, read the reasons and confirm a move with a reason. The operator remains responsible for confirmation.

## Vessel and berth

Planners register vessels with a valid IMO number, create voyage visits and reserve berths. The API checks time overlap, length and draft. Record actual arrival/departure only when observed. PORTEX does not perform certified vessel stability planning.

## Customs, finance and holds

Customs officers submit and decide declarations. A customs approval does not remove financial, security, damage, documentation or operational holds. Finance issues immutable line snapshots and records partial/full payments with a unique operation key. Do not record the same payment under a new key after a timeout; first check the invoice.

## Gate

Verify the appointment, driver/truck, container, seal, condition and weight. Gate-out succeeds only for the correct lifecycle state with customs approval, financial clearance and no active hold. The generated verification ID is non-sensitive; do not encode personal data in QR values.

## Equipment, maintenance and work orders

Available equipment can be assigned once. Record failures and maintenance promptly. Start/complete work orders through named actions; duplicate completion is rejected. Simulated readings/adapters are labeled.

## Language, errors and support

Switch English/Arabic in the header; codes remain left-to-right. Record the request ID shown in an error when contacting support. A red/reconnecting indicator means live events may be delayed; refresh authoritative records after reconnection.
