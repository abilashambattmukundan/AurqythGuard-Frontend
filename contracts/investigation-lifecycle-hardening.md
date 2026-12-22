# Investigation lifecycle extension — UI contract

This extension uses the existing Investigation Centre and lifecycle panel. It does not create a second investigation module.

## Manager controls
- Cancel a pending employee explanation or customer confirmation with a required reason.
- Close an investigation with a required disposition and rationale.
- Reopen a closed investigation with a required rationale.
- Show the outstanding-request count and block the close action until all requests and submitted appeals are resolved or cancelled.
- Show closure actor/time and rationale in the investigation record.

## Status semantics
A risk signal is a factual human-reviewed indicator, not proof of fraud. Employee or customer non-response/expiry is not a negative confirmation. Closure records administrative disposition only and does not generate a disciplinary outcome.

## API
- `POST /support/investigation-explanations/{requestId}/cancel` accepts `{ reason }`.
- `POST /support/investigation-confirmations/{requestId}/cancel` accepts `{ reason }`.
- `PATCH /support/investigations/{investigationId}/close` accepts `{ disposition, rationale }`.
- `PATCH /support/investigations/{investigationId}/reopen` accepts `{ rationale }`.