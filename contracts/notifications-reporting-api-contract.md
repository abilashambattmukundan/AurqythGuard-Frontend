
# Notifications and Reporting API Contract

All routes are relative to `/api/v1` and require the authenticated user's bearer token. The backend must derive tenant, branch and user scope from the validated session; clients must not be trusted to select another tenant or expand their permissions.

## Notifications

### `GET /notifications/inbox?take=100`
Returns `{ "items": NotificationItem[] }`, ordered newest first. `take` is bounded server-side.

`NotificationItem`: `id`, `title`, `message`, `createdAt` (ISO-8601), `severity` (`info|warning|success|critical`), `read`, `acknowledged`, optional `category`, optional nullable `actionUrl`.

### `PATCH /notifications/{id}/read`
Marks the current user's notification as read. Must be idempotent and reject cross-user IDs without disclosing their existence.

### `POST /notifications/{id}/acknowledgement`
Records an auditable acknowledgement by the current user. Must be idempotent and enforce any required acknowledgement policy.

### `GET /notifications/preferences`
Returns `emailEnabled`, `pushEnabled`, `inAppEnabled` and a `categories` map of category key to boolean.

### `PUT /notifications/preferences`
Updates only the authenticated user's preferences. Validate category keys against server-supported categories. Push/email delivery remains dependent on configured providers and registered devices.

## Reporting

### `GET /reports/analytics`
Query: `from`, `to` (ISO date), optional `branchId`, `employeeId`, `departmentId`.

Returns:
- `generatedAt`
- `metrics[]`: `key`, `label`, numeric `value`, optional `previousValue`, optional `unit`, optional `trend`
- `trend[]`: `date`, `visits`, `attendance`, `tasksCompleted`
- `branchBreakdown[]` and `departmentBreakdown[]`: `id`, `label`, `visits`, `attendanceRate`, `tasksCompleted`

Server must validate date ranges, enforce tenant and branch scoping, authorize employee-level filters, aggregate only permitted data, and avoid exposing personal data not needed for the report.

### `GET /reports/analytics/export`
Uses the same filters plus `format=csv|xlsx`; returns a downloadable file with the correct content type and safe filename. Export must use the same query and authorization path as the analytics endpoint, audit the export, and prevent formula injection in CSV cells.

## Implemented notification contract\n\nThe backend implements the notification inbox, unread count, idempotent read, explicit acknowledgement, archive, per-user channel/category preferences, tenant-scoped delivery receipts and signed provider receipts. The preferences contract is `GET/PUT /notifications/preferences`; acknowledgement is `POST /notifications/inbox/{id}/acknowledgement`. The backend stores preferences on the authenticated user record and never accepts a caller-selected user or tenant ID. Push/email delivery remains dependent on external provider configuration.\n\nThe analytics contract above is not fully implemented: the backend currently exposes overview, attendance, CRM and visit aggregates plus CSV exports. Do not call `/reports/analytics` or `/reports/analytics/export` until those endpoints and XLSX export are implemented.\n\n## Error contract
Use standard API problem responses with stable error codes. `401` indicates expired authentication; `403` indicates insufficient permission; `400` indicates invalid filters; `404` for inaccessible resource IDs must not disclose cross-tenant existence. UI must never substitute demo figures for production API failures.
