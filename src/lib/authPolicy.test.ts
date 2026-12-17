import { describe, expect, it } from "vitest";
import { authenticationProvider, requiresEntra } from "./authPolicy";

describe("authentication provider policy", () => {
  it("requires Entra for all administrator roles", () => {
    for (const role of ["Company Owner", "Company Admin", "HR Admin", "FieldGuard Super Admin"] as const) {
      expect(requiresEntra(role)).toBe(true);
      expect(authenticationProvider(role)).toBe("entra");
    }
  });
  it("keeps operational and customer accounts on application authentication", () => {
    for (const role of ["Field Manager", "Regional Manager", "Finance Manager", "Auditor", "Field Employee", "Customer"] as const) {
      expect(requiresEntra(role)).toBe(false);
      expect(authenticationProvider(role)).toBe("application");
    }
  });
});
