# Stage 6 — Support desk and investigation API contracts

All endpoints are tenant-scoped by the authenticated principal. The server derives tenant, branch and employee identity from the session; clients must not choose or override tenant identity. Every mutation must be permission-checked and audited.

## Employee support

- `GET /api/v1/support/tickets/me` — tickets visible to the authenticated employee.
- `POST /api/v1/support/tickets` — create a ticket with `{ subject, category, priority, description }`.
- `GET /api/v1/support/tickets/{ticketId}` — read only when requester or authorized support staff.
- `POST /api/v1/support/tickets/{ticketId}/comments` — add `{ message }`; enforce visibility and content limits.

## Support desk

- `GET /api/v1/support/tickets` — permission-scoped queue; filters may include status, category, priority, assignee and date range.
- `PATCH /api/v1/support/tickets/{ticketId}/assignment` — assign `{ assigneeUserId }`; validate assignee belongs to same tenant and has support permission.
- `PATCH /api/v1/support/tickets/{ticketId}/status` — transition `{ status }`; enforce an explicit server-side transition matrix and require resolution notes when closing/resolving if policy requires.
- `GET /api/v1/support/tickets/{ticketId}` — include authorized requester, assignment, SLA, status history and comments.

Allowed statuses: `open`, `in-progress`, `waiting-for-requester`, `resolved`, `closed`. Reopening a closed ticket must be a separately authorized transition.

## Investigation evidence

- `POST /api/v1/investigations/{caseId}/evidence` — multipart upload with one `file` field.
- Enforce per-tenant case access, reviewer permissions, file-size and content-type allowlists, malware scanning, private object storage, cryptographic digest, immutable evidence metadata and retention policy.
- Do not trust client-supplied uploader, tenant, integrity status or timestamps. The server derives these values.
- Return evidence metadata only; downloads must use an authorized, short-lived access mechanism.

## Security and operational requirements

- Apply tenant and branch isolation on every read and write; do not trust IDs from the browser.
- Audit ticket creation, comments, assignment, status changes, evidence upload, evidence access, findings and appeal decisions.
- Use optimistic concurrency/version checks for concurrent ticket updates.
- Apply rate limits, request-size limits, safe text rendering and attachment scanning.
- Return structured validation and authorization errors. The UI must never display success until the server confirms the mutation.
