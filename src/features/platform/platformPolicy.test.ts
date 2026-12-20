import { describe, expect, it } from "vitest";
import { validatePlatformDraft } from "./platformPolicy";

describe("platform administration draft validation", () => {
  it("does not expose direct tenant registration outside verified onboarding", () => {
    expect(validatePlatformDraft("Companies", {})).toBeNull();
  });
  it("validates subscription plan prices and limits against the backend DTO", () => {
    expect(validatePlatformDraft("Plans & features", {
      code: "PRO", name: "Pro", currency: "INR", monthlyPrice: "-1", annualPrice: "0",
      maxEmployees: "10", maxBranches: "2", trialDays: "14", features: "crm"
    })).toContain("Monthly price");
  });
  it("requires all subscription plan contract fields", () => {
    expect(validatePlatformDraft("Plans & features", { code: "PRO" })).toContain("name is required");
  });
  it("validates subscription plan feature keys and currency", () => {
    expect(validatePlatformDraft("Plans & features", {
      code: "PRO", name: "Pro", currency: "INR", monthlyPrice: "10", annualPrice: "100",
      maxEmployees: "10", maxBranches: "2", trialDays: "14", features: " "
    })).toContain("features is required");
  });
  it("does not expose unsupported subscription mutations in the admin policy", () => {
    expect(validatePlatformDraft("Subscriptions", {})).toBeNull();
  });
  it("does not validate announcement drafts before an API exists", () => {
    expect(validatePlatformDraft("Platform announcements", {})).toBeNull();
  });
});
