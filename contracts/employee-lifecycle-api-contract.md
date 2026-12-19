# Employee lifecycle API contract (frontend proposal)

These endpoints are required by the Stage 5 employee lifecycle interface. They are **not assumed to exist** in the current backend.

## Read lifecycle history
`GET /api/v1/employees/{employeeId}/lifecycle-events`

Returns an array (or `{ items: [] }`) of events containing `id`, `eventType`, `effectiveDate`, `reason`, `reference`, `createdAt`, and `createdBy`. Results must be tenant-scoped and permission-checked.

## Record lifecycle event
`POST /api/v1/employees/{employeeId}/lifecycle-events`

Request:
```json
{
  "eventType": "promotion",
  "effectiveDate": "2026-12-18",
  "reason": "Approved promotion decision and supporting context.",
  "reference": "HR-CASE-1042"
}
```

Allowed event types: `onboarding_completed`, `probation_completed`, `promotion`, `transfer`, `contract_renewal`, `suspension`, `termination`, `reactivation`.

The server must validate state transitions, effective dates, actor permissions, employee and tenant scope, and required approval policy. It must append an immutable audit record and reject duplicate/replayed requests. Termination, suspension and reactivation require stronger authorization and any configured approval workflow. The frontend does not infer or directly mutate the employee's status; it records a proposed lifecycle event and displays only the server-confirmed result.
