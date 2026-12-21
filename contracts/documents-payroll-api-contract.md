
# Stage 9 — Documents and Payroll API Contract

This contract describes the frontend requirements for the next backend implementation. It does not claim that these endpoints already exist.

## Existing frontend routes currently used

| Method | Route | Purpose |
|---|---|---|
| GET | `/employees` | HR employee selector |
| GET | `/employees/{employeeId}/documents` | Employee document list |
| POST | `/employees/{employeeId}/documents` | Upload a file as multipart form data |
| GET | `/documents/{documentId}` | Download a document |
| GET | `/documents/me` | Employee's own document list |
| GET | `/payroll` | Payroll register |
| POST | `/payroll` | Create a draft payroll record |
| POST | `/payroll/{payrollId}/publish` | Publish a payroll record |
| GET | `/payroll/me` | Employee's own payroll records |

The existing payroll create request accepts `employeeId`, `year`, `month`, `grossAmount`, `deductionAmount`, `currency` and `reference`. The current client preview is gross less deductions only.

## Employee document lifecycle extensions required

Recommended endpoints:

- `GET /employees/{employeeId}/documents?status=&category=&expiresBefore=`
- `POST /employees/{employeeId}/documents` — multipart file plus metadata (`category`, `documentType`, `issuedAt`, `expiresAt`, `retentionClass`).
- `GET /documents/{documentId}`
- `GET /documents/{documentId}/audit`
- `POST /documents/{documentId}/review` — approve/reject with mandatory reason.
- `POST /documents/{documentId}/acknowledgements` — employee acknowledgement with document version/hash and timestamp.
- `POST /documents/{documentId}/signature-requests` — initiate configured provider workflow; never represent a typed name or checkbox as a legally valid e-signature.
- `GET /documents/{documentId}/signature-status`
- `POST /documents/{documentId}/retention-actions` — policy-controlled archive/delete request, with legal-hold checks.
- `GET /documents/me` — employee's own records and pending acknowledgements.

Document metadata should include `id`, `tenantId`, `branchId`, `employeeId`, `name`, `category`, `contentType`, `sizeBytes`, `sha256`, `version`, `reviewStatus`, `issuedAt`, `expiresAt`, `acknowledgementStatus`, `acknowledgedAt`, `signatureStatus`, `retentionUntil`, `createdAt`, and audit actor identifiers. Tenant and branch scope must be derived/validated server-side. Downloads must authorize every request and use short-lived access or streamed responses; do not expose storage keys.

## Implemented payroll salary-structure contract (paired backend feature branch)

The backend feature branch `feat/payroll-salary-structures` adds these endpoints:

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | `/payroll/salary-structures?branchId=&employeeId=` | `payroll.structure.manage` | List branch defaults and employee-specific structures |
| POST | `/payroll/salary-structures` | `payroll.structure.manage` | Create a versioned salary structure |
| POST | `/payroll/salary-structures/{structureId}/deactivate` | `payroll.structure.manage` | Deactivate a structure without deleting history |

Create request: `branchId`, optional `employeeId`, `name`, `monthlyBasic`, three-letter `currency`, `effectiveFrom`, optional `effectiveTo`, and `components` (the same component input shape accepted by payroll calculation).

Payroll calculation selects the effective employee-specific structure first, then the branch default. The chosen structure ID, version and name are copied into the payroll calculation snapshot. When no effective structure exists, the existing explicit monthly-basic and component inputs remain the fallback.

## Payroll extensions required

Recommended endpoints:

- `GET /payroll/periods`
- `POST /payroll/periods` — create a period with date range and currency.
- `POST /payroll/periods/{periodId}/lock`
- `POST /payroll/periods/{periodId}/reopen` — privileged, reasoned and audited.
- `GET /payroll?periodId=&employeeId=&state=`
- `POST /payroll/{payrollId}/calculate` — server-side calculation using versioned statutory rules.
- `GET /payroll/{payrollId}`
- `GET /payroll/{payrollId}/payslip` — authorized PDF download.
- `GET /payroll/exports?periodId=&format=csv|xlsx`

Payroll records should contain itemized earnings and deductions, employer contributions, employee contributions, tax bases, exemptions, rule-set version, calculation timestamp, approval history, publication timestamp and payslip version. The server must calculate and validate all statutory amounts. The browser must never be the authority for EPF, ESI, professional tax, TDS or other statutory calculations.

## Suggested item structures

- Earnings: `code`, `label`, `amount`, `taxable`, `recurring`.
- Deductions: `code`, `label`, `amount`, `statutory`, `employeeContribution`.
- Employer contributions: `code`, `label`, `amount`, `statutory`.
- Payslip: `id`, `payrollId`, `employeeId`, `periodId`, `version`, `publishedAt`, `downloadAvailable`.

## Security and correctness requirements

- Enforce tenant, branch, employee and role authorization on every endpoint.
- Finance/HR permissions must be distinct from employee self-service access.
- Require idempotency keys for upload, acknowledgement, signature initiation, payroll calculation and publication where retries could duplicate effects.
- Audit all document access, review, acknowledgement, signing, retention, payroll calculation, approval, locking, reopening and publication events.
- Encrypt stored files and sensitive payroll data; validate file signatures, size, malware scan status and allowed formats server-side.
- Apply retention schedules, legal holds, access logging, export controls and privacy/deletion workflows.
- Never expose payroll data across employees, branches or tenants.
- All monetary calculations use decimal precision and currency-specific rounding on the server.


## Implemented statutory tax configuration contract (paired feature branches)

The backend feature branch adds:

| Method | Route | Permission | Purpose |
|---|---|---|---|
| GET | `/payroll/tax-configurations?branchId=` | `payroll.tax.manage` | List branch tax configurations |
| POST | `/payroll/tax-configurations` | `payroll.tax.manage` | Create an effective-dated configuration |
| POST | `/payroll/tax-configurations/{configurationId}/deactivate` | `payroll.tax.manage` | Deactivate a configuration while preserving history |

Create request: `branchId`, `name`, `effectiveFrom`, optional `effectiveTo`, and `components`. Tax configurations accept statutory employee-deduction components only. Supported calculation methods follow the payroll component contract (`Fixed`, `PercentageOfBasic`, `PercentageOfGross`). The server selects the active branch configuration effective on the payroll period start date, appends its components to the salary-structure or request components, and records configuration ID/version/name in the immutable calculation snapshot. No jurisdiction-specific tax rates are hardcoded; tenant administrators must supply and verify applicable rules.


## Employee payroll self-service

- `GET /payroll/me` returns only published payroll records for the authenticated employee (`id`, `year`, `month`, `netAmount`, `currency`, `state`, `publishedAt`). Tenant and employee ownership are derived from the authenticated actor; no employee ID is accepted from the client.
- `GET /payroll/me/{payrollId}/pdf` returns a PDF only when the record belongs to the authenticated employee and is published.
- Employee self-service displays records from the list endpoint and exposes PDF download only for published records.

## Published payslip PDF

- `GET /api/v1/payroll/{payrollId}/payslip.pdf`
- Requires `payroll.manage` and the caller's tenant and branch access.
- Only records in the `Published` state are downloadable; drafts return not found.
- The PDF is rendered from the immutable `BreakdownJson` captured when payroll was calculated. It does not recalculate using current salary or statutory configuration.
- Response content type: `application/pdf`; filename is generated by the API.
- The payroll register exposes a download action only for published records.

## Implemented document template and acknowledgement workflow

The following backend routes are implemented in `DocumentManagementEndpoints` and are now consumed by the HR and employee workspaces:

| Method | Route | Purpose |
|---|---|---|
| GET | `/document-templates` | List tenant templates and versions |
| POST | `/document-templates` | Create an immutable template version |
| POST | `/document-templates/{templateId}/deactivate` | Retire a version without changing existing assignment snapshots |
| POST | `/employees/{employeeId}/document-assignments` | Assign an active template to an employee |
| GET | `/document-assignments?page=&pageSize=&state=` | List branch-scoped assignments |
| GET | `/document-assignments/me` | List the authenticated employee's own assignments |
| POST | `/document-assignments/{assignmentId}/acknowledge` | Record one-time employee acknowledgement |
| POST | `/document-assignments/{assignmentId}/archive` | Archive an assignment after retention expires |
| POST | `/documents/retention/execute` | Process up to 500 retention-expired assignments in the caller's branch scope |

Template creation request: `code`, `title`, `version`, `content`, `retentionDays`, `requiresSignature`.

Assignment request: `templateId`, optional `dueAt` (ISO-8601 timestamp). Assignment records preserve the exact template code, version and content snapshot.

Acknowledgement request: `signatoryName`, `acknowledgementText`. The backend binds the authenticated employee and user, stores the timestamp and SHA-256 evidence hash, and permits acknowledgement only once while the assignment is in the Assigned state.

**Signature limitation:** this is an auditable acknowledgement record, not a qualified electronic signature, identity-proofed signing flow or external e-signature provider integration. The UI does not represent it as one.

**Retention:** archive is blocked until `retentionUntil`; the HR retention action invokes the server-side batch processor. Tenant and branch access are enforced by the API. Employee self-service reads and acknowledges only the authenticated employee's assignments.


Template governance note: the server requires sequential version numbers per tenant/template code, atomically retires the previous active version when a new version is created, and enforces a single active version in PostgreSQL. Existing assignments continue to use their immutable content snapshots.
