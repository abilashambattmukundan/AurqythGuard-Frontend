
import { describe, expect, it } from "vitest";
import { calculateNetPay, formatPayrollPeriod, validatePayrollDraft, type PayrollDraft } from "./payrollPolicy";

const valid: PayrollDraft = {
  employeeId: "employee-1", year: 2026, month: 12, grossAmount: 50000,
  deductionAmount: 5000, currency: "INR", reference: "PAY-2026-12-001",
};

describe("payroll policy", () => {
  it("accepts a valid payroll draft", () => expect(validatePayrollDraft(valid)).toBeNull());
  it("requires an employee", () => expect(validatePayrollDraft({ ...valid, employeeId: " " })).toContain("employee"));
  it("rejects invalid payroll months", () => expect(validatePayrollDraft({ ...valid, month: 13 })).toContain("month"));
  it("rejects deductions above gross earnings", () => expect(validatePayrollDraft({ ...valid, deductionAmount: 50001 })).toContain("exceed"));
  it("rejects invalid currency codes", () => expect(validatePayrollDraft({ ...valid, currency: "rupee" })).toContain("currency"));
  it("calculates net pay to two decimal places", () => expect(calculateNetPay(1000.1, 100.05)).toBe(900.05));
  it("formats a payroll period", () => expect(formatPayrollPeriod(2026, 12)).toBe("December 2026"));
});
