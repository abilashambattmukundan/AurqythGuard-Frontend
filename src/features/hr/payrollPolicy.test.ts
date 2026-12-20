import { describe, expect, it } from "vitest";
import { formatPayrollPeriod, validatePayrollDraft, type PayrollDraft } from "./payrollPolicy";

const valid: PayrollDraft = {
  employeeId: "employee-1",
  year: 2026,
  month: 12,
  monthlyBasic: 50000,
  paidDays: 26,
  payableDays: 26,
  currency: "INR",
  reference: "PAY-2026-12-001",
  components: [],
};

describe("payroll policy", () => {
  it("accepts a valid payroll calculation draft", () => expect(validatePayrollDraft(valid)).toBeNull());
  it("requires an employee", () => expect(validatePayrollDraft({ ...valid, employeeId: " " })).toContain("employee"));
  it("rejects invalid payroll months", () => expect(validatePayrollDraft({ ...valid, month: 13 })).toContain("month"));
  it("rejects zero basic pay", () => expect(validatePayrollDraft({ ...valid, monthlyBasic: 0 })).toContain("basic"));
  it("rejects negative paid days", () => expect(validatePayrollDraft({ ...valid, paidDays: -1 })).toContain("Paid days"));
  it("rejects paid days greater than payable days", () => expect(validatePayrollDraft({ ...valid, paidDays: 27 })).toContain("cannot exceed"));
  it("rejects payable days above the backend maximum", () => expect(validatePayrollDraft({ ...valid, payableDays: 32 })).toContain("between 1 and 31"));
  it("rejects zero payable days", () => expect(validatePayrollDraft({ ...valid, payableDays: 0 })).toContain("between 1 and 31"));
  it("rejects invalid currency codes", () => expect(validatePayrollDraft({ ...valid, currency: "rupee" })).toContain("currency"));
  it("requires a bounded payroll reference", () => expect(validatePayrollDraft({ ...valid, reference: " " })).toContain("reference"));
  it("formats a payroll period", () => expect(formatPayrollPeriod(2026, 12)).toBe("December 2026"));
});
