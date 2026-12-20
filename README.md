# AurqythGuard Frontend

React web client for the AurqythGuard workforce platform.

## Implemented web workflows

The web application currently provides a company workspace with connected API workflows for:
- Authentication, refresh-cookie sessions, MFA handling and permission-aware navigation.
- Dashboard overview and employee/branch management.
- Attendance review, employee attendance history, correction requests and reviews.
- Schedules, branch geofences, live location snapshots and aggregated location heatmaps.
- Tasks, visits, leave, expenses and payroll records supported by the current API.
- Employee document upload/list/download, device management and tenant-scoped audit history.
- Employee self-service screens for supported attendance and workforce operations.

The frontend deliberately displays unavailable states for product areas that do not yet have backend APIs. A navigation entry or design concept does not mean that workflow is implemented.

## Not yet implemented end-to-end

The current API contract does not provide complete workflows for customer verification, CRM leads/campaigns, route planning and territories, schedule exceptions and work-mode policies, attendance exception management, full HR support and employee lifecycle, statutory payroll and PDF payslips, document signing/letters/retention, notification inbox and delivery receipts, reporting/export analytics, fraud investigations, or platform-wide tenant/subscription administration.

See [docs/API_CONTRACT.md](docs/API_CONTRACT.md) for the connected route inventory and known API gaps. These areas must remain visibly unavailable until both the backend capability and frontend workflow are implemented and tested.

## Authentication providers

- Company Owner, Company Admin, HR Admin and FieldGuard Super Admin sign in through Microsoft Entra ID (MSAL). Configure `VITE_ENTRA_TENANT_ID`, `VITE_ENTRA_CLIENT_ID` and the exposed API `VITE_ENTRA_API_SCOPE`.
- Field Manager, Regional Manager, Finance Manager, Auditor, Field Employee and Customer use tenant-code/email/password authentication.
- The frontend never decides a user's permissions. The backend validates the provider token, resolves the internal identity and enforces tenant-scoped permissions.
- See the backend `docs/ENTRA_AUTHENTICATION.md` runbook for administrator identity provisioning.

## Technology

- React 19, TypeScript and Vite
- React Router and TanStack Query
- Axios API client and Zod validation
- Recharts, Framer Motion and Lucide
- Responsive installable PWA shell

## Local development

```bash
npm install
cp .env.example .env
npm run dev
```

Set `VITE_API_BASE_URL` to the backend API base URL (default: `/api/v1`). Configure an approved map tile provider for production map rendering.

## Container deployment

A production static-web container is available through the repository `Dockerfile`. It builds the Vite application and serves the generated PWA with Nginx on port `8080`, including SPA route fallback and a `/healthz` endpoint.

Example build (replace the API URL and public Entra application settings with the staging values):

```bash
docker build --pull \\
  --build-arg VITE_API_BASE_URL=https://YOUR-API-DOMAIN/api/v1 \\
  --build-arg VITE_APP_ENV=staging \\
  --build-arg VITE_ENTRA_TENANT_ID=YOUR-ENTRA-TENANT-ID \\
  --build-arg VITE_ENTRA_CLIENT_ID=YOUR-ENTRA-API-CLIENT-ID \\
  -t aurqythguard-web:staging .
```

Only public browser configuration belongs in Vite build arguments. Never pass database passwords, JWT signing keys, bootstrap secrets, Razorpay secrets or other server credentials to the frontend build. Configure the backend CORS allowlist with the exact HTTPS frontend origin. The container build is validated in CI; publishing and deployment still require a provisioned registry/host and staging domain.

## Validation

```bash
npm run typecheck
npm run test
npm run build
```

A successful CI run is required for every proposed change. A passing frontend build does not prove that a deployed backend, external providers, or complete end-to-end workflows are operational.

## Security boundaries

- Access tokens are held in memory; browser refresh tokens use HttpOnly cookies.
- Backend authorization and tenant/branch isolation remain authoritative.
- Navigation visibility is not an authorization boundary.
- Employee location must be limited to disclosed and authorized work activity.
- Authenticated API responses are excluded from PWA caching.
- Never place database, JWT, bootstrap, webhook, SMTP or provider secrets in frontend configuration.

## Mobile application boundary

The separate Flutter employee application is not part of this repository's web implementation and is not modified by this frontend work.
