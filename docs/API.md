# API

Base path: `/api/v1`. Swagger is served at `/api/docs`. Send `Authorization: Bearer <access-token>`; refresh/logout use the strict HttpOnly cookie.

Core routes include auth login/refresh/logout/logout-all/me/change-password; user list, activation/deactivation and administrative password reset; container list/create/detail, transition, discharge, assign-slot, relocate, release and holds; vessel/visit/berth reservation create/edit/cancel; yard map and recommendations; truck/driver/appointment/gate transactions; customs submit/approve/reject; invoice list/create/payments; equipment assignment; maintenance; work orders/complete; dashboard; notifications; audit; users and roles.

Administrative account operations require `user.manage`. Deactivation and password changes revoke outstanding refresh sessions and invalidate access tokens through the user session version. Password values are never returned or written to audit records. Berth reservation mutations require `berth.assign`; edits revalidate overlap, vessel length and draft inside a Serializable transaction, while the PostgreSQL exclusion constraint remains the final buffered-overlap guard.

Pagination uses `page` and `pageSize` (maximum 100). Search and state filters are module specific. Errors have stable codes and include the request ID.

Example:

```json
{"error":{"code":"INVALID_TRANSITION","message":"Cannot transition IMPORT container from EXPECTED to GATE_OUT","details":{"allowed":["ARRIVED"]},"requestId":"..."}}
```

Idempotent payment and gate operations require a UUID key. Reusing the same key returns the stored operation; a different logical operation must use a new key.
