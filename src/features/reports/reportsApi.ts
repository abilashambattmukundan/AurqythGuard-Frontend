
import { api } from "../../lib/api";
import { buildReportQuery, type ReportFilters } from "./reportPolicy";

export interface ReportMetric {
  key: string;
  label: string;
  value: number;
  previousValue?: number | null;
  unit?: string;
  trend?: "up" | "down" | "stable";
}
export interface ReportTrendPoint {
  date: string;
  visits: number;
  attendance: number;
  tasksCompleted: number;
}
export interface ReportBreakdown {
  id: string;
  label: string;
  visits: number;
  attendanceRate: number;
  tasksCompleted: number;
}
export interface ReportsAnalytics {
  generatedAt: string;
  metrics: ReportMetric[];
  trend: ReportTrendPoint[];
  branchBreakdown: ReportBreakdown[];
  departmentBreakdown: ReportBreakdown[];
}

export async function getReportsAnalytics(filters: ReportFilters): Promise<ReportsAnalytics> {
  const response = await api.get<ReportsAnalytics>("/reports/analytics", { params: buildReportQuery(filters) });
  return response.data;
}

export async function downloadReportExport(filters: ReportFilters, format: "csv" | "xlsx"): Promise<void> {
  const response = await api.get("/reports/analytics/export", {
    params: { ...buildReportQuery(filters), format },
    responseType: "blob",
  });
  const blob = new Blob([response.data], { type: format === "csv" ? "text/csv;charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `aurqythguard-analytics-${filters.from}-to-${filters.to}.${format}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
