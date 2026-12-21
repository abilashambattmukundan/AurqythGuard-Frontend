# Employee lifecycle API contract

The employee lifecycle workflow is implemented by the authenticated HR API. Tenant, employee and branch identity are resolved and authorized by the backend; callers must not submit a tenant ID or rely on browser-side status changes.

## Read employee profile

`GET /api/v1/hr/employees/{employeeId}`

Requires `hr.read`. Returns employee identity/contact fields, joining date, current employment status, branch ID/name and created/updated timestamps. An employee outside the caller's tenant or accessible branch is returned as not found.

## Read employment history

`GET /api/v1/hr/employees/{employeeId}/employment-history`

Requires `hr.read`. Returns `{ items: [...] }`, ordered by effective date and creation time descending. Each item contains:
- `id`
- `eventType`
- `effectiveDate`
- `reason`
- `performedByUserId`
- `createdAt`

The current API does not return a free-form `reference` or actor display name.

## Record an employment event

`POST /api/v1/hr/employees/{employeeId}/employment-events`

Requires `hr.manage`.

Request:

```json
{
  "action": "suspend",
  "effectiveDate": "2026-12-22",
  "reason": "Approved HR decision and supporting context."
}
```

Supported actions:
- `activate` — activate an invited employee.
- `reinstate` — reinstate a suspended employee.
- `suspend` — suspend an active employee.
- `terminate` — terminate an employee who is not already terminated.

The backend validates the current employment state and rejects invalid transitions with `409 invalid_employment_transition`. It records an employment event, updates the employee state, writes an audit event and commits the mutation in a database transaction. Suspension and termination deactivate the linked user and revoke active refresh sessions; reinstatement reactivates the linked user.

A successful request returns HTTP 201 with the event ID, employee ID, event type, effective date, reason and resulting employee status. Invalid actions return `400 invalid_action`; inaccessible employees are not disclosed.

## Not currently supported

Promotion, transfer, probation completion, contract renewal, arbitrary lifecycle references, approval chains and a separate replay/idempotency-key contract are not exposed by this API. The UI must not present those as completed workflow capabilities.
