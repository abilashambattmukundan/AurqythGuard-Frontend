import { describe, expect, it } from "vitest";
import { isSupportedQrImage, isValidOtp } from "./verificationPolicy";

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
});
