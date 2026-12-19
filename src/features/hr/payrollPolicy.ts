
export interface PayrollDraft {
  employeeId: string;
  year: number;
  month: number;
  grossAmount: number;
  deductionAmount: number;
  currency: string;
  reference: string;
}

export function validatePayrollDraft(draft: PayrollDraft): string | null {
  if (!draft.employeeId.trim()) return "Select an employee.";
  if (!Number.isInteger(draft.year) || draft.year < 2000 || draft.year > 2200) return "Enter a valid payroll year.";
  if (!Number.isInteger(draft.month) || draft.month < 1 || draft.month > 12) return "Select a valid payroll month.";
  if (!Number.isFinite(draft.grossAmount) || draft.grossAmount <= 0) return "Gross earnings must be greater than zero.";
  if (!Number.isFinite(draft.deductionAmount) || draft.deductionAmount < 0) return "Deductions cannot be negative.";
  if (draft.deductionAmount > draft.grossAmount) return "Deductions cannot exceed gross earnings.";
  if (!/^[A-Z]{3}$/.test(draft.currency)) return "Use a three-letter ISO currency code.";
  if (!draft.reference.trim()) return "Enter a payroll reference.";
  return null;
}

export function calculateNetPay(grossAmount: number, deductionAmount: number): number {
  if (!Number.isFinite(grossAmount) || !Number.isFinite(deductionAmount)) return 0;
  return Math.max(0, Math.round((grossAmount - deductionAmount + Number.EPSILON) * 100) / 100);
}

export function formatPayrollPeriod(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
}
