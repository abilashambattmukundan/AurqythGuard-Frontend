# Customer visit verification API contract

This is the frontend/backend contract introduced by the customer visit verification workflow. The endpoints are not assumed to exist in the current backend; they must be implemented and tested during the backend phase before this workflow can be used in production.

All routes are relative to `/api/v1` and require an authenticated customer session authorized for the requested visit. The server must derive tenant and customer identity from the authenticated principal, never from client-supplied tenant identifiers.

## Request an OTP

`POST /customer/visits/{visitId}/verification-challenges`

Request:

```json
{ "method": "email" }
```

`method` is `email` or `sms`.

Response:

```json
{
  "challengeId": "opaque-single-use-id",
  "maskedDestination": "a***@example.com",
  "expiresAt": "2026-12-18T12:00:00Z"
}
```

The server sends the code only to a previously verified contact method and must never return the OTP itself.

## Request a QR challenge

`POST /customer/visits/{visitId}/verification-challenges/qr`

Response:

```json
{
  "challengeId": "opaque-single-use-id",
  "qrCodeDataUrl": "data:image/png;base64,...",
  "expiresAt": "2026-12-18T12:00:00Z"
}
```

The QR image must encode a short-lived, signed, opaque challenge. It must be purpose-bound to this visit, tenant and customer, expire quickly, and be redeemable only once. It must not encode personal data, an access token, or a reusable visit identifier. The server must validate and consume the challenge atomically when scanned by the authorized field application.

## Confirm using OTP

`POST /customer/visits/{visitId}/verification-challenges/{challengeId}/confirm`

Request:

```json
{ "code": "123456" }
```

The server validates the challenge purpose, visit/customer/tenant binding, expiry, attempt limit and one-time state, then atomically confirms the visit and writes an audit event. Invalid or expired codes must not change visit state.

## Security and behavior requirements

- Rate-limit challenge creation and verification by customer, visit, contact destination and source context.
- Store only a secure verifier/hash of the OTP; never log OTPs or QR payloads.
- Enforce a short expiry and bounded verification attempts; invalidate previous active challenges according to server policy.
- Make successful redemption atomic and idempotent only for the same consumed challenge; reject replay and cross-visit use.
- Return structured validation errors without exposing whether unrelated customer accounts or contact details exist.
- Audit challenge issue, delivery outcome, failed attempt, successful verification and replay rejection without recording secrets.
- Do not treat frontend timers, local state or QR image visibility as proof of verification. The backend is authoritative.

## Read QR challenge status

`GET /customer/visits/{visitId}/verification-challenges/{challengeId}`

Response:

```json
{ "status": "pending" }
```

`status` is `pending`, `consumed`, `expired` or `revoked`. The customer portal polls this endpoint while a QR challenge is active and refreshes the visit history only after the server reports `consumed`.
