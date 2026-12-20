import { api } from "../../lib/api";
import { buildReportQuery, type ReportFilters } from "./reportPolicy";

type CountRow = { status: string; count: number };
type OverviewResponse = {
  period: { from: string; to: string };
  activeEmployees: number;
  attendanceEvents: number;
  attendanceAwaitingReview: number;
  leads: CountRow[];
  visits: CountRow[];
  expensesAwaitingReview: number;
};
type AttendanceResponse = {
  period: { from: string; to: string };
  daily: Array<{ date: string; total: number; accepted: number; pendingReview: number; rejected: number }>;
};
type CrmResponse = { total: number; consented: number; statuses: CountRow[] };
type VisitsResponse = { total: number; statuses: CountRow[] };

export interface ReportMetric {
  key: string;
  label: string;
  value: number;
  previousValue?: number | null;
  unit?: string;
}
export interface ReportTrendPoint {
  date: string;
  attendance: number;
}
export interface ReportsAnalytics {
  generatedAt: string;
  metrics: ReportMetric[];
  trend: ReportTrendPoint[];
  crm: CrmResponse;
  visits: VisitsResponse;
}

export async function getReportsAnalytics(filters: ReportFilters): Promise<ReportsAnalytics> {
  const params = buildReportQuery(filters);
  const [overview, attendance, crm, visits] = await Promise.all([
    api.get<OverviewResponse>("/reports/overview", { params }),
    api.get<AttendanceResponse>("/reports/attendance", { params }),
    api.get<CrmResponse>("/reports/crm", { params }),
    api.get<VisitsResponse>("/reports/visits", { params }),
  ]);
  const data = overview.data;
  return {
    generatedAt: new Date().toISOString(),
    metrics: [
      { key: "activeEmployees", label: "Active employees", value: data.activeEmployees },
      { key: "attendanceEvents", label: "Attendance events", value: data.attendanceEvents },
      { key: "attendanceAwaitingReview", label: "Attendance awaiting review", value: data.attendanceAwaitingReview },
      { key: "leads", label: "CRM leads", value: crm.data.total },
      { key: "visits", label: "Scheduled visits", value: visits.data.total },
      { key: "expensesAwaitingReview", label: "Expenses awaiting review", value: data.expensesAwaitingReview },
    ],
    trend: attendance.data.daily.map((item) => ({ date: String(item.date).slice(0, 10), attendance: item.total })),
    crm: crm.data,
    visits: visits.data,
  };
}

export type ReportExport = "attendance" | "employees" | "crm-leads" | "visits" | "expenses";

export async function downloadReportExport(filters: ReportFilters, dataset: ReportExport): Promise<void> {
  const response = await api.get(`/exports/${dataset}.csv`, {
    params: buildReportQuery(filters),
    responseType: "blob",
  });
  const blob = new Blob([response.data], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `aurqythguard-${dataset}-${filters.from}-to-${filters.to}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
