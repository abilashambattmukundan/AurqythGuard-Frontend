import { describe, expect, it } from "vitest";
import { roleFallbackModules } from "./navigation";

describe("role fallback navigation",()=>{
  it("limits HR administration to people and time operations",()=>{
    expect(roleFallbackModules["HR Admin"]).toEqual(["employees","attendance","schedules"]);
  });
  it("keeps finance access focused on expenses and reporting",()=>{
    expect(roleFallbackModules["Finance Manager"]).toEqual(["overview","expenses","reports"]);
  });
  it("provides platform-only modules to the super administrator",()=>{
    expect(roleFallbackModules["FieldGuard Super Admin"]).toContain("subscriptions");
    expect(roleFallbackModules["FieldGuard Super Admin"]).toContain("security");
  });
});
