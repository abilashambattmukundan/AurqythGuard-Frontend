# Frontend API contract

This document records the API surface expected by the web client. All endpoints are relative to `VITE_API_BASE_URL` (default `/api/v1`). The backend remains authoritative for authentication, tenant isolation and permissions.

## Session and navigation

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/identity/me` | Resolve the authenticated user, role, tenant and branch context |
| POST | `/identity/login` | Start a session; use secure HttpOnly cookies |
| POST | `/identity/logout` | Revoke the current session |
| GET | `/identity/me/navigation` | Return permission-scoped navigation items |
| POST | `/identity/mfa/verify` | Complete privileged-user MFA challenge when enabled |

The client uses cookie credentials and XSRF protection. It does not persist access tokens in local storage.

## Company workspace

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/dashboard/overview` | Metrics, activity, visit trend, team pulse |
| GET/POST/PUT | `/employees` | Employee directory and lifecycle |
| GET | `/attendance` | Attendance records and exceptions |
| GET/POST/PUT | `/schedules` | Shift and work schedule management |
| GET | `/locations/live` | Authorized live operations |
| GET | `/visits` | Visit and customer activity |
| GET | `/routes` | Routes and territories |
| GET/POST/PUT | `/tasks` | Tasks and campaigns |
| GET | `/verification` | Visit verification evidence |
| GET | `/fraud/cases` | Risk and investigation queue |
| GET | `/expenses` | Expense and reimbursement workflows |
| GET | `/reports` | Permission-scoped reports |
| GET | `/tenants/settings` | Company settings |\n| GET/POST/PUT | `/tenants/branches` | Branch management |\n| GET/POST/PUT | `/tenants/departments` | Department management |\n| GET/POST/PUT | `/tenants/territories` | Territory management |\n| GET | `/tenants/policies` | Company policy configuration |\n| GET | `/devices` | Device registration and trust status |\n| GET | `/identity/sessions` | Authentication session history |\n| GET | `/attendance/leave` | Leave and break management |\n| GET/POST | `/geofences` | Geofence management |\n| GET | `/locations/activity` | Field activity timeline |\n| GET | `/customers/qr-codes` | Customer QR code management |\n| GET | `/verification/challenges` | Dynamic QR and OTP challenges |\n| GET | `/visits/evidence` | Visit evidence review |\n| GET | `/customers/discovery` | New customer discovery queue |\n| GET | `/visits/lifecycle` | Visit lifecycle management |\n| GET | `/fraud/rules` | Fraud detection rules |\n| GET | `/fraud/device-integrity` | Device integrity events |\n| GET | `/verification/identity` | Employee identity checks |\n| GET | `/fraud/collusion` | Anti-collusion patterns |\n| GET | `/audit/evidence` | Evidence integrity audit |\n| GET | `/fraud/assessments` | Risk assessments |\n| GET | `/investigations` | Investigation centre |\n| GET/POST | `/campaigns` | Campaign management |\n| GET/POST | `/sales/leads` | Lead and sales opportunities |\n| GET | `/analytics/productivity` | Productivity analytics |\n| GET | `/reports/daily` | Daily work reports |\n| GET | `/expenses/reimbursements` | Reimbursements |\n| GET | `/incentives` | Incentives and commissions |\n| GET | `/notifications` | Notification feed |\n| GET | `/analytics/advanced` | Advanced analytics |\n| GET | `/search` | Permission-scoped global search |
| GET | `/support/tickets` | Support history |

## Customer verification portal

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/customer/summary` | Customer portal summary |
| GET | `/customer/visits` | Visit history and pending confirmations |
| POST | `/customer/visits/{id}/confirm` | Submit an explicit visit confirmation |
| GET | `/customer/locations` | Registered business locations |
| GET | `/customer/profile` | Verified business profile |

## Super-admin portal

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/platform/overview` | Platform-wide KPIs |
| GET | `/platform/tenants` | Tenant directory |
| GET | `/platform/health` | Service health |
| GET | `/platform/subscriptions` | Subscription and billing records |
| GET | `/platform/usage` | Usage and infrastructure |
| GET | `/platform/security/events` | Platform security events |
| GET | `/platform/audit` | Global audit trail |\n| GET/POST | `/platform/announcements` | Platform announcements |\n| GET | `/platform/security` | Security and compliance controls |

## Response conventions

- Collection endpoints should return an array or an object containing `items`, `data` or `results`.
- Dashboard overview should return `metrics`, `activity`, `trend`, `summary` and `teamPulse`.
- Session response must include `id`, `displayName`, `email`, `role` and `permissions`; `tenantId` and `branchName` are optional.
- Use stable resource IDs for update and confirmation routes.
- Return structured validation errors and correlation IDs.
- All tenant-owned records must be scoped server-side by the authenticated tenant and permitted branch/region.
- Navigation filtering is presentation only. Every API operation must independently enforce authorization.
- Do not cache authenticated API responses in the PWA service worker.
