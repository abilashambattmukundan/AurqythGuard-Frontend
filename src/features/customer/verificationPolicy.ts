export type CustomerQrIssueResponse = {
  challengeId: string;
  visitId: string;
  token: string;
  expiresAt: string;
};
export type CustomerQrPayload = Pick<CustomerQrIssueResponse, "challengeId" | "visitId" | "token">;
export function isValidOtp(value: string): boolean {
  return /^\d{6}$/.test(value);
}
export function isSupportedQrImage(value: string): boolean {
  return value.startsWith("data:image/png;base64,");
}
export function createCustomerQrPayload(value: CustomerQrIssueResponse): string {
  if (!value.challengeId || !value.visitId || !value.token) throw new Error("The QR challenge response is incomplete.");
  const expiry = Date.parse(value.expiresAt);
  if (!Number.isFinite(expiry) || expiry <= Date.now()) throw new Error("The QR challenge has expired.");
  return JSON.stringify({ challengeId: value.challengeId, visitId: value.visitId, token: value.token });
}
export function parseCustomerQrPayload(raw: string, expectedVisitId: string): CustomerQrPayload {
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error("This QR code is not a valid visit-verification code."); }
  if (!value || typeof value !== "object") throw new Error("Invalid QR payload.");
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.challengeId !== "string" || !candidate.challengeId ||
      typeof candidate.visitId !== "string" || typeof candidate.token !== "string" || !candidate.token ||
      candidate.visitId !== expectedVisitId || candidate.challengeId.length > 64 || candidate.token.length > 256) {
    throw new Error("This QR code does not belong to the selected visit.");
  }
  return { challengeId: candidate.challengeId, visitId: candidate.visitId, token: candidate.token };
}
