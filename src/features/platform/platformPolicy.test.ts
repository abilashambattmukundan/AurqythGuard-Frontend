import { describe, expect, it } from "vitest";
import { validatePlatformDraft } from "./platformPolicy";

describe("platform administration draft validation", () => {
  it("requires tenant registration fields", () => {
    expect(validatePlatformDraft("Companies", { name: "Acme" })).toContain("slug is required");
  });
  it("validates tenant slugs", () => {
    expect(validatePlatformDraft("Companies", { name: "Acme", slug: "bad slug", adminEmail: "admin@acme.test", region: "IN" })).toContain("Tenant slug");
  });
  it("validates primary administrator email", () => {
    expect(validatePlatformDraft("Companies", { name: "Acme", slug: "acme", adminEmail: "invalid", region: "IN" })).toContain("email");
  });
  it("accepts a valid tenant registration", () => {
    expect(validatePlatformDraft("Companies", { name: "Acme", slug: "acme-01", adminEmail: "admin@acme.test", region: "IN" })).toBeNull();
  });
  it("rejects invalid plan prices and limits", () => {
    expect(validatePlatformDraft("Plans & features", { name: "Pro", code: "PRO", currency: "INR", monthlyPrice: "-1", employeeLimit: "0", features: "crm" })).toContain("Monthly price");
  });
  it("rejects a renewal date before the start date", () => {
    expect(validatePlatformDraft("Subscriptions", { tenantId: "t1", planId: "p1", billingCycle: "monthly", startAt: "2026-12-18", renewalAt: "2026-12-01" })).toContain("Renewal date");
  });
  it("requires an announcement body", () => {
    expect(validatePlatformDraft("Platform announcements", { title: "Maintenance", audience: "all-tenants" })).toContain("body is required");
  });
});
