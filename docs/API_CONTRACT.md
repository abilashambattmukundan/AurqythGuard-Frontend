# AurqythGuard web integration contract

The web client calls the ASP.NET Core API at `VITE_API_BASE_URL` (default `/api/v1`). This document reflects the current frontend/backend mainline contract; verify the deployed backend commit before release. The backend remains authoritative for authentication, tenant isolation and permissions.

## Authentication and session lifecycle

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/identity/login` | Tenant-code, email, password and optional TOTP/recovery code sign-in |
| POST | `/identity/refresh` | Rotate the HttpOnly refresh-token cookie and issue a new short-lived access token |
| POST | `/identity/logout` | Revoke the refresh-token cookie and clear it |
| GET | `/identity/sessions` | List the authenticated user's recent refresh-token sessions with safe device/network metadata only |
| DELETE | `/identity/sessions/{sessionId}` | Revoke one of the authenticated user's sessions |
| POST | `/identity/sessions/revoke-all` | Revoke all active sessions for the authenticated user |
| GET | `/identity/me` | Return user, employee, tenant, branch, normalized role and permission claims |
| POST | `/identity/mfa/enroll` | Begin TOTP enrollment |
| POST | `/identity/mfa/confirm` | Confirm TOTP and receive one-time recovery codes |
| POST | `/identity/mfa/disable` | Disable MFA with a current authenticator/recovery code |
| POST | `/identity/mfa/recovery-codes` | Rotate single-use recovery codes |
| POST | `/identity/password-reset/request` | Request a generic password-reset response |
| POST | `/identity/password-reset/complete` | Complete password reset with a one-time token |
| POST | `/identity/invitations/accept` | Accept a one-time employee invitation |
| POST | `/identity/bootstrap-owner` | Provision the first tenant owner (bootstrap key required) |

The access token is held in memory only and attached as a bearer token. The web client identifies itself with `X-Client-Type: web`; its refresh token is issued only as an HttpOnly cookie scoped to `/api/v1/identity`, never exposed to JavaScript or stored in localStorage. Native clients retain the backend's existing JSON refresh-token contract; this integration does not modify their repository. The browser sends credentials for refresh/logout. For cross-origin HTTPS deployments, configure the exact frontend origin in `Cors:AllowedOrigins`; the backend sets `SameSite=None; Secure` cookies on HTTPS. Local HTTP development uses a same-site Lax cookie.

MFA is a single login request with optional `mfaCode`; the backend does not use the old two-step `/identity/mfa/verify` challenge route.

Session history never returns raw refresh tokens or token hashes. Revocation prevents future refresh; already-issued access tokens remain valid until their short expiry.

## Implemented company and workforce APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/dashboard/overview` | Tenant/employee-scoped workforce metrics, seven-day visit trend and review counts |
| GET/POST | `/employees` | List and create employees |
| GET | `/branches` | List tenant branches |
| POST | `/branches` | Create a branch |
| GET | `/attendance` | Permission-scoped attendance event list |
| GET | `/attendance/me` | Authenticated employee attendance history |
| POST | `/attendance/events` | Record a GPS/PIN/QR/manager attendance event |
| POST | `/attendance/sync` | Submit idempotent offline attendance batch |
| GET | `/attendance/corrections` | Permission-scoped correction queue |
| GET | `/attendance/exceptions?limit=200` | Tenant-scoped feed of attendance records flagged for review or rejected; requires `attendance.review` |
| GET | `/attendance/corrections/me` | Employee correction history |
| POST | `/attendance/corrections` | Submit an attendance correction |
| POST | `/attendance/corrections/{id}/review` | Approve/reject a correction with note |
| GET/POST | `/schedules` | List and create weekly employee schedules |
| GET/POST | `/leads` | List and create tenant-scoped CRM leads; PATCH `/leads/{leadId}/status` advances pipeline status; requires `visit.manage` |
| GET/POST | `/leads/{leadId}/follow-ups` | List and schedule lead follow-ups; requires `visit.manage` |
| GET/POST | `/schedule-exceptions` | List and create tenant-scoped day-off, shift-override and unavailability exceptions; requires `schedule.manage` |
| GET/POST | `/work-mode-policies` | List and create tenant-, branch- or employee-scoped OnSite, Remote and Hybrid policies; requires `schedule.manage` |
| GET | `/employees/{employeeId}/schedules` | List one employee's schedules |
| POST | `/branches/geofences` | Create a branch geofence |
| GET | `/geofences` | List tenant geofences |
| GET | `/branches/{branchId}/geofence` | Read a branch geofence |
| GET | `/locations/live` | Latest GPS attendance point per employee, previous 12 hours |
| GET | `/locations/heatmap?windowMinutes=60` | Rounded-coordinate aggregate check-in/rejected-event heatmap |
| GET/POST | `/tasks` | List and create tenant tasks |
| GET | `/tasks/me` | Authenticated employee task list |
| PATCH | `/tasks/{taskId}/status` | Employee task status transition |
| POST | `/leave` | Submit leave request |
| GET | `/leave` | Permission-scoped leave review queue |
| GET | `/leave/me` | Employee leave history |
| POST | `/leave/{leaveId}/review` | Approve/reject leave |
| POST | `/visits` | Create visit |
| GET | `/visits` | Permission-scoped visit list |
| GET | `/visits/me` | Employee visit list |
| PATCH | `/visits/{visitId}` | Employee visit lifecycle transition |
| POST | `/expenses` | Submit expense claim |
| GET | `/expenses` | Permission-scoped expense queue |
| GET | `/expenses/me` | Employee expense history |
| POST | `/expenses/{expenseId}/review` | Approve/reject expense |
| POST | `/payroll` | Create a payroll record |
| GET | `/payroll` | Permission-scoped payroll records |
| GET | `/payroll/me` | Employee payroll records |
| POST | `/payroll/{payrollId}/publish` | Publish a payroll record |
| GET | `/employees/{employeeId}/documents` | List employee documents |
| POST | `/employees/{employeeId}/documents` | Upload PDF/PNG/JPEG employee document |
| GET | `/documents/me` | Employee document list |
| GET | `/documents/{documentId}` | Download authorized employee document |
| DELETE | `/documents/{documentId}` | Soft-delete employee document |
| GET | `/devices` | List tenant device registrations |
| POST | `/devices` | Register current employee device |
| DELETE | `/devices/{deviceId}` | Revoke current employee device |
| GET | `/audit` | Permission-scoped audit history |
| GET | `/health` | API health |

Collections return arrays or `{ items: [...] }`. The dashboard intentionally scopes non-employee-read users to their own employee record; users with `employee.read` see tenant-level aggregates. Live employee locations require `employee.read`; the heatmap returns rounded, aggregated coordinates only.

## Public company onboarding APIs

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/onboarding/plans` | Public, rate limited | Return active subscription plans and safe public pricing/limits only |
| POST | `/onboarding/companies` | Public, rate limited; `Idempotency-Key` required | Submit a company onboarding application; no password or Entra object ID is accepted |
| POST | `/onboarding/applications/{applicationId}/verify-owner` | Authenticated Microsoft Entra API access token with `access_as_user` scope; rate limited | Bind the application to the verified Entra `tid` + `oid`; token email must match the submitted owner email |
| GET | `/platform/onboarding/applications` | Allowlisted platform administrator | List and filter pending/reviewed applications |
| POST | `/platform/onboarding/applications/{applicationId}/approve` | Allowlisted platform administrator | Atomically provision tenant, initial branch, Entra-linked owner, permissions and subscription |
| POST | `/platform/onboarding/applications/{applicationId}/reject` | Allowlisted platform administrator | Reject a pending application with a reason |

The public application flow does not create a tenant or local-password account. Owner verification must complete before approval. Platform access requires both a valid Entra API token and the server-side `PlatformAdmin:EntraObjectIds` allowlist; ordinary Entra sign-in is not sufficient. Approval is transactional and repeated/concurrent approval attempts must not provision duplicate tenants or subscriptions. See the backend `docs/API_ENDPOINTS.md` and `docs/SECURITY.md` for authoritative route and security details.

## Additional implemented workflows

### Customer portal and visit verification
- `GET /customer/profile`, `PATCH /customer/profile/contact`, `GET /customer/visits`, `GET /customer/locations` and `GET /customer/summary`.
- `POST /customer/visits/{visitId}/verification/otp`, `POST /customer/visits/{visitId}/verification/confirm-otp` and `POST /customer/visits/{visitId}/verification/confirm-qr`.
- Visit rejection, feedback, reporting and response history are available under `/customer/visits/{visitId}`.
- The API derives customer, tenant and visit ownership from the authenticated customer principal; client-supplied IDs do not grant cross-customer access.

### CRM campaigns and route planning
- CRM campaigns: `GET/POST /crm/campaigns`, campaign detail, audience preview, activation, state changes and recipient management. Requires campaign permissions.
- Marketing consent: `PUT /leads/{leadId}/marketing-consent`.
- Territories: `GET/POST /territories` and `POST /territories/{territoryId}/deactivate`.
- Routes and stops: `GET/POST /routes`, `GET/POST /routes/{routeId}/stops`, and state transitions for routes and stops.
- These workflows are tenant- and branch-scoped by the backend.

### Support and investigations
- Support queue and ticket creation: `GET/POST /support/tickets`; employee self-service queue: `GET /support/tickets/me`.
- Ticket detail/messages, assignment and state changes are exposed under `/support/tickets/{ticketId}`.
- Ticket-linked investigations: `POST /support/tickets/{ticketId}/investigations`, `GET /support/investigations`, investigation detail, entries and state changes.
- Investigation entries support notes, findings and pre-existing application-managed evidence references. There is no multipart evidence-upload, fraud scoring, employee-explanation request, customer-confirmation request or appeal decision API.

### Notifications and platform administration
- Notification inbox: `GET /notifications/inbox`, unread count, mark-read, acknowledgement, read-all and archive.
- Notification preferences: `GET/PUT /notifications/preferences`, stored against the authenticated user; tenant delivery receipts and signed provider receipt callbacks are also implemented.
- External FCM/APNs/email/SMS provider delivery still requires operator-configured provider credentials and a trusted delivery adapter.
- Platform tenant catalogue, subscription plans, usage, onboarding review and platform billing invoice ledger have backend routes. Platform support is read-only.
- Platform audit telemetry is available through `/platform/audit/events` and `/platform/audit/summary`; it covers platform-admin actions only and does not expose tenant-private audit details.
- Authentication/security-event telemetry, announcements and compliance evidence management remain unavailable.

### Geofence alert policy and review
- `PATCH /branches/{branchId}/geofence/alert-policy` configures a branch geofence alert policy (`enabled`, `minimumOutsideMeters`, `cooldownMinutes`). Policies are disabled by default.
- `GET /geofences/alerts` returns the authorized branch-scoped alert queue.
- `POST /geofences/alerts/{alertId}/acknowledge` records an authorized acknowledgement.
- `POST /geofences/alerts/{alertId}/resolve` requires a resolution note and records the resolving actor.
- Alerts are generated for sufficiently distant GPS breaches in online attendance and offline sync. The server stores no raw GPS coordinates in alert records and deduplicates repeated events by employee/branch cooldown window.
- These alerts are operational review signals only; they do not automatically discipline employees or change attendance decisions.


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

### Reports
- Available reports: `GET /reports/overview`, `/reports/attendance`, `/reports/crm` and `/reports/visits`.
- CSV and XLSX exports are available for attendance, employees, CRM leads, visits and expenses at `/exports/{dataset}.csv` and `/exports/{dataset}.xlsx`, with the same tenant/branch permission checks, 50,000-row cap and server-side audit event.
- Performance and territory reports are available through `/reports/performance` and `/reports/territories`; a separate `/reports/analytics` aggregation endpoint is not part of the current contract.

## Current backend gaps

The following capabilities still need backend implementation or configured-environment acceptance before the related UI can be considered fully operational:

- Document signing, qualified electronic signatures, company letterhead generation and legally controlled signature evidence. Employee file upload/download, templates, assignments, acknowledgements and retention workflows are implemented; acknowledgement is not a qualified e-signature.
- Full fraud case management: risk-signal ingestion/scoring, employee explanation requests, customer confirmation, immutable evidence lifecycle, findings/disciplinary decisions and appeals. The implemented investigation API is ticket-linked support investigation and evidence management, not a complete fraud adjudication platform.
- Identity session history and a full user-visible session/device revocation history beyond existing refresh-token rotation and device registration controls.
- Configurable geofence alert thresholds and alert lifecycle APIs. Geofence creation and GPS attendance checks are implemented.
- Authentication/security-event telemetry, announcements and compliance evidence management.
- Additional advanced analytics beyond the implemented overview, attendance, CRM, visit, performance and territory reports.
- External push/email/SMS provider delivery in a configured environment. Notification preferences, inbox acknowledgements and delivery suppression are implemented, but real provider credentials/adapters remain operator configuration and acceptance gates.
- Real Microsoft Entra owner-verification and allowlisted platform-admin acceptance testing in the target environment. CI uses controlled test identity fixtures and does not prove production tenant configuration.

The UI must not issue requests to absent endpoints or present local/demo values as production data. A feature is considered integrated only when its frontend contract, backend route, authorization, persistence, migration, tests and error handling are all verified.

## Local development and CORS

1. Start the backend at `http://localhost:5000`.
2. Set backend `Cors:AllowedOrigins` / `Cors__AllowedOrigins__0` to `http://localhost:5173`.
3. Set frontend `VITE_API_BASE_URL=http://localhost:5000/api/v1`.
4. Start the web client on `http://localhost:5173`.

Production must use HTTPS for both frontend and API, an exact HTTPS CORS origin, and persistent secure Data Protection keys. Never put database, JWT, bootstrap, webhook or SMTP secrets in frontend environment variables. Authenticated responses must not be cached by the PWA service worker.
