# CRM campaigns and automation frontend contract

This frontend expects tenant-scoped, permission-checked endpoints under `/api/v1`.
All identifiers are opaque IDs. The server must derive tenant scope from the authenticated session; clients must not be trusted to choose or override tenant IDs.

## Campaigns

- `GET /campaigns?status={status}` — returns `{ items: Campaign[] }` (or a Campaign array).
- `POST /campaigns` — creates a campaign. Body: `name`, `objective`, `description?`, `startsAt?`, `endsAt?`, `territoryId?`, `ownerEmployeeId?`, `budgetAmount?`, `currency`.
- `POST /campaigns/{campaignId}/status` — body `{ status }`. Server validates permitted transitions and caller permissions.

Campaign response fields: `id`, `name`, `objective`, `description?`, `status`, `startsAt?`, `endsAt?`, `territoryId?`, `ownerEmployeeId?`, `budgetAmount?`, `currency?`.

Statuses: `Draft`, `Scheduled`, `Active`, `Paused`, `Completed`, `Cancelled`.

## Automation rules

- `GET /campaigns/{campaignId}/automation-rules` — returns `{ items: AutomationRule[] }` (or an AutomationRule array).
- `POST /campaigns/{campaignId}/automation-rules` — body `{ name, trigger, action }`.
- `PATCH /campaigns/{campaignId}/automation-rules/{ruleId}` — body `{ enabled }`.

Automation rule response fields: `id`, `name`, `trigger`, `action`, `enabled`.

Supported initial trigger values: `LeadCreated`, `LeadStatusChanged`, `VisitVerified`, `FollowUpOverdue`, `CampaignStarted`.

Supported initial action values: `CreateFollowUp`, `AssignLead`, `NotifyOwner`, `CreateTask`.

## Security and correctness requirements

- Enforce tenant and branch scope server-side for every request and related object.
- Check granular campaign read/create/update/activate and automation manage permissions.
- Validate date ranges, currency, non-negative budgets, territory and owner membership.
- Enforce campaign lifecycle transitions server-side; do not trust a UI status dropdown.
- Automation execution must be server-side, idempotent, auditable, retry-safe and protected against duplicate event delivery.
- Validate trigger/action compatibility and prevent arbitrary code or expression execution.
- Return consistent problem details for validation, authorization, conflict and unavailable states.

**Status:** These are frontend integration contracts. They are not evidence that the backend endpoints or automation engine already exist. Until the backend implements them, the page displays API errors rather than mock success data.
