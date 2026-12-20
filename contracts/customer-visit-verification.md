# Customer visit verification API contract

All routes are relative to `/api/v1`. The backend derives tenant and customer identity from the authenticated principal and validates visit ownership server-side.

## Employee issues a QR challenge

`POST /customers/{customerId}/verification/qr`

Permission: `customer.verify` (plus tenant and branch access).

Request:

```json
{ "visitId": "visit-guid" }
```

Response:

```json
{
  "challengeId": "challenge-guid",
  "visitId": "visit-guid",
  "token": "short-lived-random-secret",
  "expiresAt": "2026-12-18T12:05:00Z"
}
```

The employee portal serializes the response as a compact JSON payload containing exactly `challengeId`, `visitId` and `token`. The token is a short-lived bearer secret and must be shared only with the intended customer through a private channel. Current React issuer provides a copyable payload; a bundled QR encoder and rendered QR image are still required before camera-based scanning can be used end-to-end.

## Customer confirms a QR challenge

`POST /customer/visits/{visitId}/verification/confirm-qr`

Requires an authenticated customer session. Request:

```json
{ "challengeId": "challenge-guid", "token": "short-lived-random-secret" }
```

The server checks tenant, customer, visit, challenge method, HMAC verifier and expiry. It consumes the challenge once, writes an audit event and returns `verified`, `customerId`, `visitId` and `verifiedAt`. Verification does not itself mark the visit completed.

## Customer requests and confirms an OTP

`POST /customer/visits/{visitId}/verification/otp`

Request: `{ "channel": "email" }` or `{ "channel": "sms" }`.

`POST /customer/visits/{visitId}/verification/confirm-otp`

Request: `{ "challengeId": "challenge-guid", "code": "123456" }`.

The challenge is tenant/customer/visit-scoped, rate-limited, expires automatically and is single-use. OTP delivery is queued through the protected notification outbox. Successful verification does not itself mark the visit completed.

## Security and behavior requirements

- Never accept tenant or customer identity from client-supplied fields.
- Enforce tenant, customer, visit and branch ownership for challenge issuance and confirmation.
- Store only keyed HMAC verifiers for QR tokens and OTP codes.
- Expire QR challenges after five minutes and OTP challenges after ten minutes.
- Revoke previous pending challenges when a replacement is issued.
- Consume successful challenges atomically and reject replay.
- Audit issue and successful confirmation without recording the secret.
- Do not treat client-side timers, camera state or clipboard contents as proof of verification.
- The backend is authoritative; only server confirmation can report success.
