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
  value: number;
}
export interface ReportDetailTable {
  title: string;
  columns: Array<{ key: string; label: string }>;
  rows: Array<Record<string, string | number>>;
}
export interface ReportsAnalytics {
  generatedAt: string;
  metrics: ReportMetric[];
  trend: ReportTrendPoint[];
  details?: ReportDetailTable[];
  crm?: CrmResponse;
  visits?: VisitsResponse;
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
    trend: attendance.data.daily.map((item) => ({ date: String(item.date).slice(0, 10), value: item.total })),
    crm: crm.data,
    visits: visits.data,
  };
}


type PerformanceResponse = {
  generatedAt: string;
  totals: {
    assigned: number;
    accepted: number;
    inProgress: number;
    completed: number;
    cancelled: number;
    overdue: number;
    completionRate: number;
  };
  employees: Array<{
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    assigned: number;
    completed: number;
    inProgress: number;
    overdue: number;
    completionRate: number;
  }>;
  daily: Array<{ date: string; completed: number }>;
};

export async function getPerformanceAnalytics(filters: ReportFilters): Promise<ReportsAnalytics> {
  const response = await api.get<PerformanceResponse>("/reports/performance", {
    params: buildReportQuery(filters),
  });
  const data = response.data;
  return {
    generatedAt: data.generatedAt,
    metrics: [
      { key: "tasksAssigned", label: "Tasks assigned", value: data.totals.assigned },
      { key: "tasksCompleted", label: "Tasks completed", value: data.totals.completed },
      { key: "tasksInProgress", label: "Tasks in progress", value: data.totals.inProgress },
      { key: "tasksOverdue", label: "Overdue tasks", value: data.totals.overdue },
      { key: "taskCompletionRate", label: "Task completion rate", value: data.totals.completionRate, unit: "%" },
    ],
    trend: data.daily.map((item) => ({ date: String(item.date).slice(0, 10), value: item.completed })),
    details: [{
      title: "Employee task performance",
      columns: [
        { key: "employeeName", label: "Employee" }, { key: "employeeCode", label: "Code" },
        { key: "assigned", label: "Assigned" }, { key: "completed", label: "Completed" },
        { key: "inProgress", label: "In progress" }, { key: "overdue", label: "Overdue" },
        { key: "completionRate", label: "Completion %" },
      ],
      rows: data.employees.map((employee) => ({
        employeeName: employee.employeeName, employeeCode: employee.employeeCode,
        assigned: employee.assigned, completed: employee.completed, inProgress: employee.inProgress,
        overdue: employee.overdue, completionRate: employee.completionRate,
      })),
    }],
  };
}


type TerritoryResponse = {
  generatedAt: string;
  totals: {
    routes: number;
    publishedRoutes: number;
    inProgressRoutes: number;
    completedRoutes: number;
    cancelledRoutes: number;
    stops: number;
    completedStops: number;
    skippedStops: number;
    pendingStops: number;
    completionRate: number;
  };
  territories: Array<{
    territoryId: string | null;
    territoryName: string;
    routes: number;
    completedRoutes: number;
    stops: number;
    completedStops: number;
    skippedStops: number;
    completionRate: number;
  }>;
  daily: Array<{ date: string; routes: number }>;
};

export async function getTerritoryAnalytics(filters: ReportFilters): Promise<ReportsAnalytics> {
  const response = await api.get<TerritoryResponse>("/reports/territories", {
    params: buildReportQuery(filters),
  });
  const data = response.data;
  return {
    generatedAt: data.generatedAt,
    metrics: [
      { key: "routes", label: "Routes planned", value: data.totals.routes },
      { key: "completedRoutes", label: "Routes completed", value: data.totals.completedRoutes },
      { key: "stops", label: "Territory stops", value: data.totals.stops },
      { key: "completedStops", label: "Stops completed", value: data.totals.completedStops },
      { key: "pendingStops", label: "Stops pending", value: data.totals.pendingStops },
      { key: "territoryCompletionRate", label: "Stop completion rate", value: data.totals.completionRate, unit: "%" },
    ],
    trend: data.daily.map((item) => ({ date: String(item.date).slice(0, 10), value: item.routes })),
    details: [{
      title: "Territory coverage",
      columns: [
        { key: "territoryName", label: "Territory" }, { key: "routes", label: "Routes" },
        { key: "completedRoutes", label: "Routes completed" }, { key: "stops", label: "Stops" },
        { key: "completedStops", label: "Stops completed" }, { key: "skippedStops", label: "Stops skipped" },
        { key: "completionRate", label: "Completion %" },
      ],
      rows: data.territories.map((territory) => ({
        territoryName: territory.territoryName, routes: territory.routes, completedRoutes: territory.completedRoutes,
        stops: territory.stops, completedStops: territory.completedStops, skippedStops: territory.skippedStops,
        completionRate: territory.completionRate,
      })),
    }],
  };
}

export type ReportExport = "attendance" | "employees" | "crm-leads" | "visits" | "expenses";

export type ReportExportFormat = "csv" | "xlsx";

export async function downloadReportExport(
  filters: ReportFilters,
  dataset: ReportExport,
  format: ReportExportFormat = "csv",
): Promise<void> {
  const response = await api.get(`/exports/${dataset}.${format}`, {
    params: buildReportQuery(filters),
    responseType: "blob",
  });
  const contentType = format === "xlsx"
    ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    : "text/csv;charset=utf-8";
  const blob = new Blob([response.data], { type: contentType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `aurqythguard-${dataset}-${filters.from}-to-${filters.to}.${format}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
