# AurqythGuard web integration contract

The web client calls the ASP.NET Core API at `VITE_API_BASE_URL` (default `/api/v1`). This document records the frontend-facing contract against the backend route reference on `main`; verify the deployed backend commit before release. The backend remains authoritative for authentication, tenant isolation and permissions.

## Authentication and session lifecycle

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/identity/login` | Tenant-code, email, password and optional TOTP/recovery code sign-in |
| POST | `/identity/refresh` | Rotate the HttpOnly refresh-token cookie and issue a new short-lived access token |
| POST | `/identity/logout` | Revoke the refresh-token cookie and clear it |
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

## Current backend gaps (not callable by this web client)

The following UI concepts do not yet have corresponding backend APIs and must not be treated as operational: employee/HR support tickets; payroll salary structures, tax configuration and PDF payslip generation; document signing and company letterhead workflows; customer verification portal; route/territory management; CRM campaigns; investigation/fraud case management; notification inbox and provider delivery status; identity session history; configurable geofence alert thresholds.

The UI now avoids issuing requests to absent endpoints and labels unavailable workflows instead of fabricating results. Apply additive migrations `002_work_mode_policies.sql` and `003_crm_leads_followups.sql` to existing databases before enabling their APIs. The notification preview is intentionally empty until a user-scoped notification feed is implemented.

## Local development and CORS

1. Start the backend at `http://localhost:5000`.
2. Set backend `Cors:AllowedOrigins` / `Cors__AllowedOrigins__0` to `http://localhost:5173`.
3. Set frontend `VITE_API_BASE_URL=http://localhost:5000/api/v1`.
4. Start the web client on `http://localhost:5173`.

Production must use HTTPS for both frontend and API, an exact HTTPS CORS origin, and persistent secure Data Protection keys. Never put database, JWT, bootstrap, webhook or SMTP secrets in frontend environment variables. Authenticated responses must not be cached by the PWA service worker.
