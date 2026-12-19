
import { describe, expect, it } from "vitest";
import { documentExpiryLabel, documentLifecycleLabel, validateEmployeeDocument } from "./documentPolicy";

describe("employee document policy", () => {
  it("requires a selected file", () => expect(validateEmployeeDocument(null)).toContain("Choose"));
  it("accepts a supported PDF", () => expect(validateEmployeeDocument({ name: "offer.pdf", type: "application/pdf", size: 1024 })).toBeNull());
  it("rejects unsupported types", () => expect(validateEmployeeDocument({ name: "script.exe", type: "application/octet-stream", size: 10 })).toContain("Only"));
  it("rejects files larger than 25 MB", () => expect(validateEmployeeDocument({ name: "large.pdf", type: "application/pdf", size: 25 * 1024 * 1024 + 1 })).toContain("25 MB"));
  it("uses a server-supplied lifecycle status", () => expect(documentLifecycleLabel({ reviewStatus: "Approved" })).toBe("Approved"));
  it("does not invent a lifecycle status", () => expect(documentLifecycleLabel({})).toContain("not supplied"));
  it("formats server-supplied expiry dates", () => expect(documentExpiryLabel({ expiresAt: "2027-01-01T00:00:00Z" })).toContain("Expires"));
});
