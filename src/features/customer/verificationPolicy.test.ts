import { describe, expect, it } from "vitest";
import { createCustomerQrPayload, isSupportedQrImage, isValidOtp, parseCustomerQrPayload } from "./verificationPolicy";

describe("customer verification policy", () => {
  it("accepts only six numeric OTP digits", () => {
    expect(isValidOtp("123456")).toBe(true);
    expect(isValidOtp("12345")).toBe(false);
    expect(isValidOtp("1234567")).toBe(false);
    expect(isValidOtp("12a456")).toBe(false);
    expect(isValidOtp(" 12345")).toBe(false);
  });
  it("accepts only a PNG data URL for QR rendering", () => {
    expect(isSupportedQrImage("data:image/png;base64,AAAA")).toBe(true);
    expect(isSupportedQrImage("https://example.com/qr.png")).toBe(false);
    expect(isSupportedQrImage("data:image/svg+xml;base64,AAAA")).toBe(false);
    expect(isSupportedQrImage("javascript:alert(1)")).toBe(false);
  });
  it("serializes the exact employee-issued challenge contract", () => {
    const payload = createCustomerQrPayload({ challengeId: "c-1", visitId: "v-1", token: "secret", expiresAt: "2099-01-01T00:00:00Z" });
    expect(JSON.parse(payload)).toEqual({ challengeId: "c-1", visitId: "v-1", token: "secret" });
  });
  it("rejects expired or incomplete challenge responses", () => {
    expect(() => createCustomerQrPayload({ challengeId: "c", visitId: "v", token: "t", expiresAt: "invalid" })).toThrow();
    expect(() => createCustomerQrPayload({ challengeId: "", visitId: "v", token: "t", expiresAt: "2099-01-01T00:00:00Z" })).toThrow();
  });
  it("parses a valid payload only for the selected visit", () => {
    expect(parseCustomerQrPayload('{"challengeId":"c-1","visitId":"v-1","token":"secret"}', "v-1")).toEqual({ challengeId: "c-1", visitId: "v-1", token: "secret" });
  });
  it("rejects malformed, cross-visit and oversized payloads", () => {
    expect(() => parseCustomerQrPayload("not-json", "v-1")).toThrow();
    expect(() => parseCustomerQrPayload('{"challengeId":"c","visitId":"v-2","token":"t"}', "v-1")).toThrow();
    expect(() => parseCustomerQrPayload(JSON.stringify({ challengeId: "c", visitId: "v-1", token: "x".repeat(257) }), "v-1")).toThrow();
  });
});
