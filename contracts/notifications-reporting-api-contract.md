# Notifications and Reporting API Contract

All routes are relative to `/api/v1`. User notification routes require the authenticated user's bearer token. The backend derives tenant, user and branch scope from the validated session; clients must not send a tenant or recipient user identifier to read or mutate their own notification state.

## Notifications

### `GET /notifications/inbox`

Query parameters:
- `page` (default 1; values below 1 are normalized to 1)
- `pageSize` (default 50; bounded to 1–100)
- `unreadOnly` (optional boolean)
- `includeArchived` (optional boolean; defaults to false)

Returns `{ page, pageSize, total, items }`. Each item contains:
- `id` (UUID)
- `category`, `title`, `body`
- `readAt`, `acknowledgedAt`, `createdAt` (nullable/ISO-8601 timestamps as applicable)

Items are scoped to the authenticated user and ordered newest first. The API does not currently return the former `message`, `severity`, `read`, `acknowledged` or `actionUrl` fields. The frontend adapter may map `body` to its display `message` and derive read/acknowledged flags from the timestamps.

### `GET /notifications/inbox/unread-count`

Returns `{ unreadCount }` for the authenticated user, excluding archived notifications.

### `PATCH /notifications/inbox/{notificationId}/read`

Marks the current user's notification as read. Repeating the operation preserves the original `readAt` timestamp. Returns `{ id, readAt, isRead }`. Archived notifications are not mutable through this route.

### `POST /notifications/inbox/{notificationId}/acknowledgement`

Records an acknowledgement for the current user and also marks the notification as read. Repeating the operation preserves the original acknowledgement timestamp. Returns `{ id, readAt, acknowledgedAt, isRead }`. Archived notifications cannot be acknowledged.

### `POST /notifications/inbox/read-all`

Marks all currently unread, non-archived notifications for the authenticated user as read. Returns `{ markedRead, readAt }`.

### `POST /notifications/inbox/{notificationId}/archive`

Archives the current user's notification. Returns `{ id, archivedAt }`. Archived items are omitted from the default inbox query.

### `GET /notifications/preferences`

Returns `emailEnabled`, `pushEnabled`, `inAppEnabled` and a `categories` map of supported category keys to booleans. If no preferences have been stored, the backend returns enabled defaults.

### `PUT /notifications/preferences`

Accepts the same shape as the GET response. Supported categories are `attendance`, `support`, `payroll`, `documents`, `security`, `system`, `billing` and `crm`. Unknown category keys are rejected. The backend stores preferences against the authenticated user's own account and audits the update. Push/email delivery still depends on provider and device configuration.

### Administrative and provider endpoints

- `GET /notifications/delivery-receipts` — requires `notifications.manage`; tenant and branch scoped, paginated, optionally filterable by status.
- `POST /notifications/inbox` — requires `notifications.manage`; creates an inbox notification for an active user in the caller's tenant and an authorized branch.
- `POST /notifications/provider-receipts` — provider callback; validates an HMAC-SHA256 signature using `Notifications:WebhookSecret`, limits payload size, and records delivered/failed status. This endpoint is anonymous at the application-auth layer but protected by the signed callback and rate limiting.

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

The analytics contract above is not fully implemented: the backend currently exposes overview, attendance, CRM and visit aggregates plus CSV exports. Do not call `/reports/analytics` or `/reports/analytics/export` until those endpoints and XLSX export are implemented.

## Error and security contract

Use standard API error responses with stable error codes. `401` indicates expired authentication; `403` indicates insufficient permission; `400` indicates invalid input; `404` for inaccessible resource IDs must not disclose cross-tenant or cross-user existence. UI must never substitute demo figures for production API failures.
