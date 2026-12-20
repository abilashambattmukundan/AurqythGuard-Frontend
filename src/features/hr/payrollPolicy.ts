export interface PayrollDraft {
  employeeId: string;
  year: number;
  month: number;
  monthlyBasic: number;
  paidDays: number;
  payableDays: number;
  currency: string;
  reference: string;
  components: Array<{
    code: string;
    name: string;
    kind: "Earning" | "Deduction" | "EmployerContribution";
    method: "Fixed" | "PercentageOfBasic" | "PercentageOfGross";
    value: number;
    isStatutory: boolean;
    isTaxable: boolean;
  }>;
}

export function validatePayrollDraft(draft: PayrollDraft): string | null {
  if (!draft.employeeId.trim()) return "Select an employee.";
  if (!Number.isInteger(draft.year) || draft.year < 2000 || draft.year > 2200) return "Enter a valid payroll year.";
  if (!Number.isInteger(draft.month) || draft.month < 1 || draft.month > 12) return "Select a valid payroll month.";
  if (!Number.isFinite(draft.monthlyBasic) || draft.monthlyBasic <= 0) return "Monthly basic pay must be greater than zero.";
  if (!Number.isInteger(draft.paidDays) || draft.paidDays < 0) return "Paid days must be a non-negative whole number.";
  if (!Number.isInteger(draft.payableDays) || draft.payableDays < 1 || draft.payableDays > 31) return "Payable days must be a whole number between 1 and 31.";
  if (draft.paidDays > draft.payableDays) return "Paid days cannot exceed payable days.";
  if (!/^[A-Z]{3}$/.test(draft.currency)) return "Use a three-letter ISO currency code.";
  if (!draft.reference.trim() || draft.reference.trim().length > 120) return "Enter a payroll reference of at most 120 characters.";
  if (!Array.isArray(draft.components)) return "Payroll components must be an array.";
  return null;
}

export function formatPayrollPeriod(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, 1)));
}
