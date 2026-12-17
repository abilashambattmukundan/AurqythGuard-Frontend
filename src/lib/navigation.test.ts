import { describe, expect, it } from "vitest";
import { roleFallbackModules } from "./navigation";

describe("role fallback navigation",()=>{
  it("gives company owners and admins full HR and territory controls",()=>{
    expect(roleFallbackModules["Company Owner"]).toEqual(expect.arrayContaining(["hr-payroll","office-attendance","employee-onboarding","hr-approvals","territory-analytics"]));
    expect(roleFallbackModules["Company Admin"]).toEqual(expect.arrayContaining(["hr-payroll","office-attendance","employee-onboarding","hr-approvals","territory-analytics"]));
  });
  it("limits HR administration to people and time operations",()=>{
    expect(roleFallbackModules["HR Admin"]).toEqual(expect.arrayContaining(["overview","employees","attendance","schedules","leave","privacy","hr-payroll","office-attendance","employee-onboarding","hr-approvals","tickets"]));
    expect(roleFallbackModules["HR Admin"]).not.toContain("expenses");
    expect(roleFallbackModules["HR Admin"]).not.toContain("territory-analytics");
  });
  it("keeps finance access focused on expenses and reporting",()=>{
    expect(roleFallbackModules["Finance Manager"]).toEqual(expect.arrayContaining(["overview","expenses","reports","reimbursements","incentives"]));
    expect(roleFallbackModules["Finance Manager"]).not.toContain("employees");
    expect(roleFallbackModules["Finance Manager"]).toContain("hr-payroll");
  });
  it("gives regional managers monthly territory compliance reporting",()=>{
    expect(roleFallbackModules["Regional Manager"]).toContain("territory-analytics");
    expect(roleFallbackModules["Regional Manager"]).toContain("tickets");
  });
  it("gives field employees self-service requests, payslips, documents and tickets",()=>{
    expect(roleFallbackModules["Field Employee"]).toEqual(expect.arrayContaining(["attendance","my-requests","my-payslips","my-documents","tickets"]));
    expect(roleFallbackModules["Field Employee"]).not.toContain("hr-payroll");
  });
  it("provides platform-only modules to the super administrator",()=>{
    expect(roleFallbackModules["FieldGuard Super Admin"]).toContain("subscriptions");
    expect(roleFallbackModules["FieldGuard Super Admin"]).toContain("security");
  });
});
