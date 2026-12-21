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

All routes below require the authenticated user and the corresponding reporting permission. The backend derives tenant scope from the authenticated actor and resolves the requested branch through the branch-access resolver. A caller cannot widen their authorized branch set by supplying a branch ID.

### Shared query parameters

- `from` (optional ISO date, inclusive). Defaults to the first day of the `to` month.
- `to` (optional ISO date, inclusive). Defaults to the current UTC date.
- `branchId` (optional UUID). A requested branch outside the caller's authorized scope is not disclosed.
- The range must be ordered and cover no more than 366 calendar days. Invalid ranges return a 400 `invalid_date_range` error.
- `employeeId` and `departmentId` are not currently supported filters.

### `GET /reports/overview`

Requires `reports.read`. Returns:
- `period: { from, to }`
- `branchId` (selected branch, or null when the scope spans multiple branches)
- `activeEmployees`, `attendanceEvents`, `attendanceAwaitingReview`, `expensesAwaitingReview` (counts)
- `leads[]: { status, count }`
- `visits[]: { status, count }`

### `GET /reports/attendance`

Requires `reports.read`. Returns `{ period, branchId, totals, daily }`:
- `totals[]: { eventType, status, count }`
- `daily[]: { date, total, accepted, pendingReview, rejected }`

### `GET /reports/crm`

Requires `reports.read`. Returns `{ period, branchId, total, consented, statuses, sources }`:
- `statuses[]: { status, count }`
- `sources[]: { source, count }` (top 20 by count)

### `GET /reports/visits`

Requires `reports.read`. Returns `{ period, branchId, total, statuses }`, where `statuses[]` contains `{ status, count }`.

### `GET /reports/performance`

Requires `reports.read`. Returns task performance within the selected period and authorized branch scope:
- `generatedAt` (backend UTC timestamp)
- `totals: { assigned, accepted, inProgress, completed, cancelled, overdue, completionRate }`
- `employees[]: { employeeId, employeeCode, employeeName, assigned, completed, inProgress, overdue, completionRate }` (up to 100 employees, ordered by completed and assigned workload)
- `daily[]: { date, completed }` (tasks grouped by completion date)

The task totals and employee rows include tasks created during the selected date range. The daily completion trend includes tasks completed during the selected date range. Completion rate is a percentage of tasks created in the period that have completed status at query time. Overdue counts include tasks whose due date has passed and whose status is neither completed nor cancelled.

### `GET /reports/territories`

Requires `reports.read`. Returns route and field-coverage metrics within the selected period and authorized branch scope:
- `generatedAt` (backend UTC timestamp)
- `totals: { routes, publishedRoutes, inProgressRoutes, completedRoutes, cancelledRoutes, stops, completedStops, skippedStops, pendingStops, completionRate }`
- `territories[]: { territoryId, territoryName, routes, completedRoutes, stops, completedStops, skippedStops, completionRate }` (up to 100 territories, ordered by completed stops)
- `daily[]: { date, routes }` (route plans grouped by planned date)

Route and territory aggregates use route plans whose planned date falls within the selected range. Stop counts are derived only from stops belonging to those routes. Unassigned routes are grouped under `Unassigned`.

### CSV exports

Each route requires `reports.export`, applies the same tenant/branch and date-range checks, writes an audit event, and returns UTF-8 CSV with a byte-order mark:
- `GET /exports/attendance.csv`
- `GET /exports/employees.csv`
- `GET /exports/crm-leads.csv`
- `GET /exports/visits.csv`
- `GET /exports/expenses.csv`

Exports are capped at 50,000 rows; exceeding the cap returns HTTP 413 and asks the caller to narrow the date range. CSV string cells beginning with spreadsheet formula characters are neutralized. There is no XLSX export endpoint at present.

### Frontend aggregation

The overview UI combines `/reports/overview`, `/reports/attendance`, `/reports/crm` and `/reports/visits`; its `generatedAt` is generated by the frontend. The Performance view calls `/reports/performance` directly and displays backend task totals, employee-level workload/completion rates and daily task completions. The Territory view calls `/reports/territories` directly and displays route lifecycle, stop completion, territory coverage and daily route counts. Both views receive `generatedAt` from the backend. Export actions call the five CSV endpoints above.

The following proposed routes and shapes are not implemented and must not be called as if available: `/reports/analytics`, `/reports/analytics/export`, `format=xlsx`, `branchBreakdown`, `departmentBreakdown`, and a combined visits/attendance/tasks trend.

## Error and security contract

Use standard API error responses with stable error codes. `401` indicates expired authentication; `403` indicates insufficient permission; `400` indicates invalid input; inaccessible branch/resource IDs must not disclose cross-tenant or cross-branch existence. UI must never substitute demo figures for production API failures.
