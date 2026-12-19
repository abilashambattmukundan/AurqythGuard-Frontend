# Routes and territories frontend API contract (Stage 4)

This contract is introduced by the web frontend. It is **not evidence that these endpoints exist on the backend**. Backend implementation, authorization, persistence, validation and integration tests are required before these workflows are live.

All endpoints are relative to the configured `/api/v1` base URL and require an authenticated user with the relevant tenant-scoped permissions. Tenant and branch identifiers must be derived and enforced by the backend; the client must not select another tenant.

## Territories

### `GET /territories`
Returns the territories visible to the caller.

```json
{
  "items": [
    {
      "id": "territory-id",
      "name": "North Kerala",
      "code": "NKR-01",
      "region": "Kozhikode, Wayanad",
      "description": "Coverage notes",
      "status": "Active",
      "employeeCount": 12,
      "routeCount": 4
    }
  ]
}
```

### `POST /territories`
Request:

```json
{
  "name": "North Kerala",
  "code": "NKR-01",
  "region": "Kozhikode, Wayanad",
  "description": "Coverage notes"
}
```

The backend must validate unique codes within the tenant, normalize names/codes, audit the mutation, and enforce the caller's territory-management permission.

## Routes

### `GET /routes`
Returns routes visible to the caller, with stop summaries or an embedded `stops` collection.

### `POST /routes`
Request:

```json
{
  "name": "Kozhikode customer visits",
  "routeDate": "2026-12-18",
  "territoryId": "territory-id",
  "assignedEmployeeId": "employee-id"
}
```

The backend must validate tenant/branch membership, employee eligibility, territory scope and route date. An omitted `territoryId` or `assignedEmployeeId` is null.

### `PATCH /routes/{routeId}/assignment`
Request:

```json
{ "assignedEmployeeId": "employee-id" }
```

The backend must verify the route and employee belong to the caller's permitted scope and record an audit event.

### `POST /routes/{routeId}/stops`
Request:

```json
{
  "customerName": "Example Customer",
  "address": "Customer address",
  "latitude": 11.2588,
  "longitude": 75.7804
}
```

Latitude and longitude must either both be supplied or both be null. The backend assigns a stable stop ID and sequence, validates customer/territory scope, and rejects invalid coordinates.

## Expected route response

```json
{
  "id": "route-id",
  "name": "Kozhikode customer visits",
  "routeDate": "2026-12-18",
  "territoryId": "territory-id",
  "territoryName": "North Kerala",
  "assignedEmployeeId": "employee-id",
  "assignedEmployeeName": "Employee name",
  "status": "Planned",
  "completedStops": 0,
  "stops": [
    {
      "id": "stop-id",
      "sequence": 1,
      "customerName": "Example Customer",
      "address": "Customer address",
      "latitude": 11.2588,
      "longitude": 75.7804,
      "status": "Planned"
    }
  ]
}
```

## Security, privacy and lifecycle requirements

- Every read and mutation must enforce tenant and branch isolation on the server.
- Do not trust client-provided employee, customer, territory or route ownership.
- Audit territory creation, route creation, assignment and stop changes.
- Use optimistic concurrency/version checks for simultaneous route edits.
- Preserve visit/stop history; do not hard-delete records that have attendance or verification evidence.
- Route optimization must be a separate server capability with a declared provider, constraints and cost controls. The frontend does not claim to calculate an optimal route.
- Location collection must be disclosed, purpose-limited and restricted to authorized work activity. This stage does not add continuous background tracking.
- Backend must return structured validation errors and stable IDs.
- Add API, authorization, tenant-isolation, concurrency and audit tests before declaring end-to-end completion.
