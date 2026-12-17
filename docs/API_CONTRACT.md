# Frontend API contract

This document records the API surface expected by the web client. All endpoints are relative to `VITE_API_BASE_URL` (default `/api/v1`). The backend remains authoritative for authentication, tenant isolation and permissions.

## Public onboarding and subscription catalogue

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/subscriptions/plans` | Publicly selectable subscription plans and billing options |
| POST | `/onboarding/companies` | Submit company registration for platform verification |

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
| POST | `/schedules/{id}/approve` | Approve schedule changes |
| POST | `/schedules/{id}/publish` | Publish schedules to employee apps |
| GET | `/schedules/exceptions` | Schedule exceptions |
| GET/PATCH | `/work-mode/policy` | Automatic work-mode start/stop and signed offline policy |
| GET | `/attendance/corrections` | Attendance correction requests |
| GET | `/attendance/exceptions` | Attendance exceptions |
| POST | `/attendance/corrections/{id}/approve` | Approve an attendance correction |
| POST | `/attendance/corrections/{id}/reject` | Reject an attendance correction |
| GET | `/locations/live` | Authorized live operations |
| GET | `/visits` | Visit and customer activity |
| GET | `/routes` | Routes and territories |
| GET/POST/PUT | `/tasks` | Tasks and campaigns |
| GET | `/verification` | Visit verification evidence |
| GET | `/fraud/cases` | Risk and investigation queue |
| GET | `/expenses` | Expense and reimbursement workflows |
| GET | `/reports` | Permission-scoped reports |
| GET | `/tenants/settings` | Company settings |
| GET/POST/PUT | `/tenants/branches` | Branch management |
| GET/POST/PUT | `/tenants/departments` | Department management |
| GET/POST/PUT | `/tenants/territories` | Territory management |
| GET | `/tenants/policies` | Company policy configuration |
| GET/POST/PUT | `/roles` | Tenant role and permission-set management |
| GET | `/devices` | Device registration and trust status |
| POST | `/devices/{id}/approve` | Approve an employee device |
| POST | `/devices/{id}/mark-lost` | Mark a device lost |
| POST | `/devices/{id}/revoke` | Revoke a compromised or lost device without deleting history |
| GET | `/identity/sessions` | Authentication session history |
| GET | `/attendance/leave` | Leave and break management |
| GET/POST | `/geofences` | Geofence management |\n| GET/PUT | `/geofences/alert-policy` | Configure automated breach count and rolling alert window |\n| GET | `/locations/heatmap` | Aggregated live check-in density and breach hotspots; authorized scope only |\n| GET/PUT | `/hr/office-location` | Configure office coordinates, attendance radius and office check-in policy |\n| GET | `/hr/requests?type=leave\|permission\|resignation\|claim` | HR approval queues, including proof metadata for claims |\n| POST | `/hr/requests/{id}/approve` | Approve a leave, permission, resignation or claim request |\n| POST | `/hr/requests/{id}/reject` | Reject a request with a recorded reason |\n| GET | `/hr/payroll/summary` | Payroll summary and run status |\n| GET/PUT | `/hr/payroll/tax-config` | PF, ESI, professional-tax slabs and TDS configuration |\n| GET | `/hr/payroll/payslips` | Employee payslip list |\n| GET | `/hr/payroll/payslips/{id}/download` | Download generated payslip PDF |\n| POST | `/hr/payroll/payslips/{id}/email` | Email payslip using configured server-side Gmail SMTP |\n| POST | `/hr/employees/invitations` | Create employee onboarding and send a secure account activation invitation |\n| GET | `/hr/onboarding` | Onboarding progress and employee document status |\n| POST | `/hr/company/letterhead` | Upload approved company letterhead asset |\n| POST | `/hr/company/signature` | Save authorized company signature asset |\n| POST | `/hr/documents` | Generate appointment, resignation-acceptance or experience letter |\n| POST | `/hr/documents/{id}/send-for-signature` | Send employee document signing invitation |\n| POST | `/hr/documents/{id}/email` | Email finalized experience letter PDF |\n| GET | `/hr/analytics/performance` | Employee performance indicators and contextual analytics |\n| GET/POST | `/support/tickets` | Employee and HR helpdesk ticket management |\n| GET | `/territories/compliance/monthly-export?month=YYYY-MM` | Regional-manager monthly territory compliance export |
| GET | `/locations/activity` | Field activity timeline |
| GET | `/customers/qr-codes` | Customer QR code management |
| GET | `/verification/challenges` | Dynamic QR and OTP challenges |
| GET | `/visits/evidence` | Visit evidence review |
| GET | `/customers/discovery` | New customer discovery queue |
| GET | `/visits/lifecycle` | Visit lifecycle management |
| GET | `/fraud/rules` | Fraud detection rules |
| GET | `/fraud/device-integrity` | Device integrity events |
| GET | `/verification/identity` | Employee identity checks |
| GET | `/fraud/collusion` | Anti-collusion patterns |
| GET | `/audit/evidence` | Evidence integrity audit |
| GET | `/fraud/assessments` | Risk assessments |
| GET | `/investigations` | Investigation case queue |
| GET | `/investigations/{id}` | Case detail, evidence, timeline, explanations and appeals |
| POST | `/investigations/{id}/explanations/request` | Request employee explanation |
| POST | `/investigations/{id}/customer-confirmation/request` | Request customer confirmation |
| POST | `/investigations/{id}/notes` | Add auditable investigation note |
| POST | `/investigations/{id}/escalate` | Escalate case for secondary review |
| POST | `/investigations/{id}/decision` | Record a human-reviewed finding and rationale |
| POST | `/investigations/{id}/appeals/review` | Record appeal review outcome |
| GET/POST | `/campaigns` | Campaign management |
| GET/POST | `/sales/leads` | Lead and sales opportunities |
| GET | `/analytics/productivity` | Productivity analytics |
| GET | `/reports/daily` | Daily work reports |
| GET | `/expenses/reimbursements` | Reimbursements |
| GET | `/incentives` | Incentives and commissions |
| GET | `/notifications` | Notification feed |
| GET | `/analytics/advanced` | Advanced analytics |
| GET | `/search` | Permission-scoped global search |
| GET | `/support/tickets` | Tenant support history |
| GET | `/privacy` | Privacy requests, disclosures and retention settings |

## HR email delivery configuration\n\nGmail SMTP must be configured only on the backend using deployment secrets (for example `smtp.gmail.com`, port `587`, TLS, a dedicated sender account and a Google App Password). Never expose SMTP credentials or app passwords in frontend environment variables or browser requests. The invitation flow sends a one-time activation link and requires password setup at first sign-in; do not email permanent plaintext passwords.\n\n## Customer verification portal

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/customer/summary` | Customer portal summary |
| GET | `/customer/visits` | Visit history and pending confirmations |
| POST | `/customer/visits/{id}/confirm` | Submit an explicit visit confirmation |
| POST | `/customer/visits/{id}/reject` | Reject an incorrect visit claim with a reason |
| POST | `/customer/visits/{id}/feedback` | Submit visit feedback |
| POST | `/customer/visits/{id}/report` | Report an incorrect employee claim |
| PATCH | `/customer/profile/contact` | Update authorized business contact details |
| GET | `/customer/locations` | Registered business locations |
| GET | `/customer/profile` | Verified business profile |

## Super-admin portal

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/platform/overview` | Platform-wide KPIs |
| GET | `/platform/tenants` | Tenant directory |
| GET | `/platform/health` | Service health |
| GET | `/platform/support/tickets` | Platform support desk and tenant escalations |
| GET | `/platform/subscriptions` | Subscription and billing records |
| GET | `/platform/usage` | Usage and infrastructure |
| GET | `/platform/security/events` | Platform security events |
| GET | `/platform/audit` | Global audit trail |
| GET/POST | `/platform/announcements` | Platform announcements |
| GET | `/platform/security` | Security and compliance controls |

## Response conventions

- Collection endpoints should return an array or an object containing `items`, `data` or `results`.
- Dashboard overview should return `metrics`, `activity`, `trend`, `summary` and `teamPulse`.
- Session response must include `id`, `displayName`, `email`, `role` and `permissions`; `tenantId` and `branchName` are optional.
- Use stable resource IDs for update and confirmation routes.
- Return structured validation errors and correlation IDs.
- All tenant-owned records must be scoped server-side by the authenticated tenant and permitted branch/region.
- Navigation filtering is presentation only. Every API operation must independently enforce authorization.
- Do not cache authenticated API responses in the PWA service worker.
