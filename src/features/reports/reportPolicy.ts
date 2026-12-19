
export interface ReportFilters {
  from: string;
  to: string;
  branchId: string;
  employeeId: string;
  departmentId: string;
}

export function validateReportFilters(filters: ReportFilters): string | null {
  if (!filters.from || !filters.to) return "Choose both a start date and an end date.";
  const from = new Date(`${filters.from}T00:00:00`);
  const to = new Date(`${filters.to}T23:59:59`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return "Enter valid report dates.";
  if (from > to) return "The start date cannot be later than the end date.";
  const days = Math.ceil((to.getTime() - from.getTime()) / 86_400_000);
  if (days > 366) return "Choose a reporting period of 366 days or less.";
  return null;
}

export function buildReportQuery(filters: ReportFilters): Record<string, string> {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value.trim() !== "")) as Record<string, string>;
}

export function formatMetric(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(value);
}
