# AurqythGuard Frontend

AurqythGuard is an intelligent field workforce management platform for verified business activity, workforce operations, anti-fraud workflows and enterprise SaaS administration.

## Web experiences in this repository

- **Company workspace:** role-scoped overview, workforce, attendance, schedules, visits, routes, geofences, tasks, verification, risk, expenses, reports, privacy, audit and support workspaces. A module registry currently defines 57 web workspaces and API routes.
- **Customer verification portal:** customer visit history, explicit visit confirmation, registered locations and verified business profile.
- **Super-admin portal:** tenant operations, subscription administration, platform usage, service health, security and global audit areas.
- **Authentication:** cookie-based sessions, MFA challenge handling and API-provided permission-aware navigation.

The product blueprint specifies a separate **Flutter employee mobile application** with offline-first field workflows. That native application is not part of this web repository.

## Technology

- React 19, TypeScript and Vite
- React Router and TanStack Query
- Axios API client, Zod session validation
- Recharts and Framer Motion
- Lucide icons and responsive glass-inspired design system
- Installable PWA shell; authenticated API responses are not cached

## Local development

```bash
npm install
cp .env.example .env
npm run dev
```

Configure `VITE_API_BASE_URL` to point to the AurqythGuard API (default: `/api/v1`). Configure `VITE_MAP_TILE_URL` with an approved map tile provider for production live-map rendering. Development uses OpenStreetMap tiles as a preview default.

## Validation

```bash
npm run typecheck
npm run test
npm run build
```

Tests are defined with Vitest. A successful local/CI run is still required before release.

## Backend integration

See [docs/API_CONTRACT.md](docs/API_CONTRACT.md) for the frontend's expected API surface and response conventions. Production business records are fetched through APIs. Development-only demo fixtures are used solely to preview the company dashboard when running Vite in development mode.

## Security and privacy boundaries

- Secure session cookies and XSRF protection; no long-lived access token in local storage.
- Backend authorization and tenant/branch isolation remain authoritative.
- Navigation visibility is not an authorization boundary.
- Employee location and privacy features must obey disclosed work schedules and stop outside authorized work windows.
- PWA caching is restricted to static assets; authenticated API responses are excluded.


## HRMS and employee self-service

- Office attendance policy: admin-managed office coordinates, configurable radius and server-enforced check-in validation.
- Employee self-service PWA: GPS check-in/out, leave and permission requests, resignation submission, proof-backed expense claims, payslip downloads, document signing and support tickets.
- HR operations: employee invitations, onboarding progress, leave/permission/resignation/claim approvals, claim-proof gating, payroll, payslip email delivery, company letterhead/signature assets, appointment/resignation/experience letters and employee performance analytics.
- Statutory payroll sub-tab: PF, ESI, professional-tax slabs and TDS configuration with effective dates.
- Geofence intelligence: configurable breach-count alert threshold, rolling window, live density/breach heatmap and isometric 3D-style territory surface.
- Regional reporting: monthly territory compliance export scoped by the authenticated regional manager's permissions.

## Backend integration requirements

The web client expects the HRMS and geofence APIs listed in [the API contract](docs/API_CONTRACT.md). Gmail SMTP must be configured in backend secrets, never in browser configuration. The backend must enforce office radius checks, statutory eligibility and calculations, approval permissions, document signing/audit trails, claim-proof validation, tenant/region scoping, notification dispatch and report generation. A one-time activation link with mandatory password setup is used instead of sending permanent plaintext passwords.

## Branch policy

Active implementation branch: `development/frontend`.

Do not merge or promote to `main` until all required frontend workflows are implemented, type checks/tests/build pass, backend contracts are verified and the release review is complete. GitHub Actions have intentionally not been configured or triggered during this work.
