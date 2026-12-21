# Stage 6 — Support desk and investigation API contracts

All endpoints are tenant-scoped by the authenticated principal. The server derives tenant, branch and employee identity from the session; clients must not choose or override tenant identity. Every mutation is permission-checked and audited.

## Employee support

- `GET /api/v1/support/tickets` — permission-scoped support queue. The current API does not expose the older `/me` queue route.
- `POST /api/v1/support/tickets` — create a ticket with `{ branchId?, subject, description, category, priority? }`; requester and tenant are derived from the authenticated actor.
- `GET /api/v1/support/tickets/{ticketId}` — read only within tenant and branch scope; response includes the ticket and messages.
- `POST /api/v1/support/tickets/{ticketId}/messages` — add `{ body, isInternal? }`; internal messages are hidden from requester-facing views.
- `PATCH /api/v1/support/tickets/{ticketId}/assignment` — assign `{ userId }`; validate assignee belongs to the same tenant and accessible branch.
- `PATCH /api/v1/support/tickets/{ticketId}/state` — transition using `{ action }`; supported actions are start, resolve, close and reopen, subject to the server-side transition matrix.

## Ticket-linked investigations

- `POST /api/v1/support/tickets/{ticketId}/investigations` — create an investigation with `{ title, summary }` linked to an existing support ticket.
- `GET /api/v1/support/investigations` — branch-scoped paginated investigation queue.
- `GET /api/v1/support/investigations/{investigationId}` — returns `{ investigation, entries }`.
- `POST /api/v1/support/investigations/{investigationId}/entries` — add `{ entryType: "Note" | "Finding" | "Evidence", body, evidenceReference? }`.
- `PATCH /api/v1/support/investigations/{investigationId}/state` — supported actions: start, close and reopen.

Evidence entries must reference an application-managed `storage://` object. The backend does not currently expose a multipart evidence-upload endpoint. The existing fraud-case UI concepts for employee explanation requests, customer confirmation requests, risk scoring, disciplinary decisions and appeal reviews are not backed by this API and must not be shown as operational until separate domain workflows are implemented.

## Security and operational requirements

- Apply tenant and branch isolation on every read and write; do not trust IDs from the browser.
- Audit ticket creation, messages, assignment, status changes, investigation creation, entries and state changes.
- Use optimistic concurrency/version checks for concurrent privileged workflow updates.
- Apply rate limits, request-size limits and safe text rendering.
- Return structured validation and authorization errors. The UI must never display success until the server confirms the mutation.
