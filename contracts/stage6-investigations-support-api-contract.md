# Stage 6 — Support desk and investigation API contracts

All endpoints are tenant-scoped by the authenticated principal. The server derives tenant, branch and employee identity from the session; clients must not choose or override tenant identity. Every mutation is permission-checked and audited.

## Employee support

- `GET /api/v1/support/tickets/me` — requester-owned tickets for the authenticated user.
- `GET /api/v1/support/tickets` — permission-scoped support queue with optional status, priority and branch filters.
- `POST /api/v1/support/tickets` — create a ticket with `{ branchId?, subject, description, category, priority? }`; requester and tenant are derived from the authenticated actor.
- `GET /api/v1/support/tickets/{ticketId}` — requester-owned or support-read access within tenant and branch scope; internal messages are hidden from requesters.
- `POST /api/v1/support/tickets/{ticketId}/messages` — add `{ body, isInternal? }`; only support managers may create internal messages.
- `PATCH /api/v1/support/tickets/{ticketId}/assignment` — assign `{ userId }`; assignee must belong to the same tenant and accessible branch.
- `PATCH /api/v1/support/tickets/{ticketId}/state` — transition using `{ action }`; supported actions are start, resolve, close and reopen, subject to the server-side transition matrix.

## Ticket-linked investigations

- `POST /api/v1/support/tickets/{ticketId}/investigations` — create an investigation with `{ title, summary }` linked to an existing support ticket.
- `GET /api/v1/support/investigations?page=1&pageSize=50&status=...` — branch-scoped paginated investigation queue; page size is capped at 100.
- `GET /api/v1/support/investigations/{investigationId}` — returns `{ investigation, entries }`.
- `POST /api/v1/support/investigations/{investigationId}/entries` — add `{ entryType: "Note" | "Finding", body }`. Evidence entries cannot be created by submitting a caller-controlled storage reference.
- `POST /api/v1/support/investigations/{investigationId}/evidence` — multipart form upload with `file` and optional `description`. Supports PDF, PNG and JPEG up to 25 MB. The backend checks the file signature, stores the object through the application storage abstraction, creates the evidence entry, and audits the upload. The tenant and branch are derived from the investigation record.
- `GET /api/v1/support/investigations/{investigationId}/evidence/{entryId}` — download only an evidence entry attached to that investigation, after tenant, branch and permission checks. Responses use private no-store caching and `X-Content-Type-Options: nosniff`.
- `PATCH /api/v1/support/investigations/{investigationId}/state` — supported actions: start, close and reopen.

## Not implemented by this contract

Employee explanation requests, customer confirmation requests, risk scoring, disciplinary decisions and appeal reviews are not backed by these APIs. They must not be shown as operational until separate domain workflows, authorization rules, audit trails, persistence and integration tests are implemented. This contract does not claim these workflows are complete.


## Investigation lifecycle extensions

- `GET/POST /support/investigations/{investigationId}/risk-signals` — read or create factual, human-reviewed risk signals. Signals are not automated fraud scores.
- `PATCH /support/investigations/{investigationId}/risk-signals/{signalId}/review` — acknowledge, dismiss or resolve with a required review note.
- `POST/GET /support/investigations/{investigationId}/explanation-requests` — create and review employee explanation requests.
- `GET /support/investigation-explanations/me` and `POST /support/investigation-explanations/{requestId}/response` — employee-owned request list and response.
- `POST/GET /support/investigations/{investigationId}/customer-confirmations` — create and review customer confirmations.
- `GET /customer/investigation-confirmations` and `POST /customer/investigation-confirmations/{requestId}/response` — customer-owned confirmation and response.
- `POST/GET /support/investigations/{investigationId}/appeals` — employee appeals referencing a finding in the same case; manager queue is branch-scoped.
- `GET /support/investigation-appeals/me` and `POST /support/investigation-appeals/{appealId}/review` — employee appeal history and authorized accept/reject decision with a reason.
- Requests are actor-owned, tenant-scoped and deadline-bound. No disciplinary decision is automatically produced.

## Security and operational requirements

- Apply tenant and branch isolation on every read and write; do not trust IDs from the browser.
- Audit ticket creation, messages, assignment, status changes, investigation creation, entries, evidence upload/download and state changes.
- Evidence references are created only by the server-side upload workflow; clients cannot point an entry at an arbitrary storage key.
- Enforce file-size and content-signature validation. Store only opaque application-managed keys in the database; never return raw storage keys to the client.
- Use safe text rendering and return structured validation and authorization errors. The UI must never display success until the server confirms the mutation.
