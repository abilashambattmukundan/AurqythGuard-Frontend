
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, BarChart3, CalendarDays, Download, FileText, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { downloadReportExport, getPerformanceAnalytics, getReportsAnalytics, getTerritoryAnalytics, type ReportExport } from "./reportsApi";
import { formatMetric, validateReportFilters, type ReportFilters } from "./reportPolicy";

type ReportKind = "overview" | "performance" | "daily" | "advanced" | "territory";
const reportTitles: Record<ReportKind, { title: string; description: string }> = {
  overview: { title: "Reports & analytics", description: "Explore permission-scoped workforce and field operation performance." },
  performance: { title: "Performance analytics", description: "Compare verified activity, attendance and completed work across teams." },
  daily: { title: "Daily reports", description: "Review operational outcomes for a selected reporting period." },
  advanced: { title: "Advanced analytics", description: "Explore trends and segmented operational indicators." },
  territory: { title: "Territory analytics", description: "Compare field coverage and verified activity across branches and territories." },
};
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
function metricIcon(key: string) {
  if (/employee|staff|user/i.test(key)) return Users;
  if (/visit|task|activity/i.test(key)) return Activity;
  if (/attendance|rate/i.test(key)) return CalendarDays;
  return BarChart3;
}
export default function ReportsAnalyticsPage({ reportKind = "overview" }: { reportKind?: ReportKind }) {
  const now = new Date();
  const [filters, setFilters] = useState<ReportFilters>({ from: dateValue(new Date(now.getFullYear(), now.getMonth(), 1)), to: dateValue(now), branchId: "" });
  const [filterError, setFilterError] = useState("");
  const [exportError, setExportError] = useState("");
  const title = reportTitles[reportKind];
  const validation = useMemo(() => validateReportFilters(filters), [filters]);
  const analytics = useQuery({ queryKey: ["reports-analytics", reportKind, filters], queryFn: () => reportKind === "performance" ? getPerformanceAnalytics(filters) : reportKind === "territory" ? getTerritoryAnalytics(filters) : getReportsAnalytics(filters), enabled: !validation, retry: false });
  const exportMutation = useMutation({
    mutationFn: (dataset: ReportExport) => downloadReportExport(filters, dataset),
    onError: () => setExportError("The export could not be generated. Check export permissions and try again."),
    onSuccess: () => setExportError(""),
  });
  const xlsxExportMutation = useMutation({
    mutationFn: (dataset: ReportExport) => downloadReportExport(filters, dataset, "xlsx"),
    onError: () => setExportError("The XLSX export could not be generated. Check export permissions and try again."),
    onSuccess: () => setExportError(""),
  });
  const update = (key: keyof ReportFilters, value: string) => setFilters((current) => ({ ...current, [key]: value }));
  const applyFilters = () => {
    const error = validateReportFilters(filters);
    setFilterError(error ?? "");
    if (!error) void analytics.refetch();
  };
  const metrics = analytics.data?.metrics ?? [];
  const trend = analytics.data?.trend ?? [];

  return <section className="module-workspace report-workspace">
    <div className="module-heading">
      <div><div className="module-kicker"><BarChart3 size={13}/> WORKFORCE INTELLIGENCE</div><h1>{title.title}<span>.</span></h1><p>{title.description}</p></div>
      <div className="module-heading-actions">
        <button className="module-refresh" onClick={() => void analytics.refetch()} disabled={analytics.isFetching}><RefreshCw size={14}/> Refresh</button>
        <button className="module-refresh" onClick={() => exportMutation.mutate("attendance")} disabled={exportMutation.isPending || Boolean(validation)}><Download size={14}/> Attendance CSV</button>
        <button className="module-refresh" onClick={() => exportMutation.mutate("employees")} disabled={exportMutation.isPending || Boolean(validation)}>Employees CSV</button>
        <button className="module-refresh" onClick={() => exportMutation.mutate("crm-leads")} disabled={exportMutation.isPending || Boolean(validation)}>CRM CSV</button>
        <button className="module-refresh" onClick={() => exportMutation.mutate("visits")} disabled={exportMutation.isPending || Boolean(validation)}>Visits CSV</button>
        <button className="module-refresh" onClick={() => exportMutation.mutate("expenses")} disabled={exportMutation.isPending || Boolean(validation)}>Expenses CSV</button>
        <button className="module-refresh" onClick={() => xlsxExportMutation.mutate("attendance")} disabled={xlsxExportMutation.isPending || Boolean(validation)}>Attendance XLSX</button>
        <button className="module-refresh" onClick={() => xlsxExportMutation.mutate("employees")} disabled={xlsxExportMutation.isPending || Boolean(validation)}>Employees XLSX</button>
        <button className="module-refresh" onClick={() => xlsxExportMutation.mutate("crm-leads")} disabled={xlsxExportMutation.isPending || Boolean(validation)}>CRM XLSX</button>
        <button className="module-refresh" onClick={() => xlsxExportMutation.mutate("visits")} disabled={xlsxExportMutation.isPending || Boolean(validation)}>Visits XLSX</button>
        <button className="module-refresh" onClick={() => xlsxExportMutation.mutate("expenses")} disabled={xlsxExportMutation.isPending || Boolean(validation)}>Expenses XLSX</button>
      </div>
    </div>

    <div className="report-panel report-filters">
      <div className="report-panel-heading"><div><h2>Report filters</h2><p>Filters are applied by the reporting API; results remain permission-scoped.</p></div><CalendarDays size={17}/></div>
      <div className="report-filter-grid">
        <label>From<input type="date" value={filters.from} max={filters.to || undefined} onChange={(event) => update("from", event.target.value)}/></label>
        <label>To<input type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => update("to", event.target.value)}/></label>
        <label>Branch ID<input value={filters.branchId} onChange={(event) => update("branchId", event.target.value)} placeholder="All branches"/></label>
        <button className="platform-admin-primary" onClick={applyFilters} disabled={Boolean(validation)}>Apply filters</button>
      </div>
      {(filterError || validation) && <div className="report-error"><AlertTriangle size={14}/>{filterError || validation}</div>}
      {exportError && <div className="report-error"><FileText size={14}/>{exportError}</div>}
    </div>

    {analytics.isLoading ? <div className="report-panel report-empty">Loading analytics from the reporting service…</div> : analytics.isError ? <div className="report-panel report-error"><AlertTriangle size={16}/> Analytics could not be loaded. No sample figures are substituted. <button onClick={() => analytics.refetch()}>Retry</button></div> : analytics.data ? <>
      <div className="report-data-meta"><span><ShieldCheck size={13}/> Tenant and role scoped</span><span>Generated {new Date(analytics.data.generatedAt).toLocaleString("en-IN")}</span></div>
      {metrics.length ? <div className="report-summary-grid">{metrics.map((metric) => { const Icon = metricIcon(metric.key); return <article key={metric.key}><span>{metric.label}</span><strong>{formatMetric(metric.value)}{metric.unit ?? ""}</strong><small>{metric.previousValue === null || metric.previousValue === undefined ? "No comparison supplied" : `Previous period: ${formatMetric(metric.previousValue)}${metric.unit ?? ""}`}</small><Icon size={17}/></article>; })}</div> : <div className="report-panel report-empty">No KPI metrics were returned for this period.</div>}
      <article className="report-panel report-chart-panel">
        <div className="report-panel-heading"><div><h2>{reportKind === "performance" ? "Daily task completions" : reportKind === "territory" ? "Daily route plans" : "Operational trend"}</h2><p>{reportKind === "performance" ? "Completed tasks grouped by completion date." : reportKind === "territory" ? "Route plans grouped by their scheduled date." : "Daily attendance events returned by the backend."}</p></div><Activity size={17}/></div>
        {trend.length ? <div className="report-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
          <defs><linearGradient id="reportVisitsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#56dce9" stopOpacity={.28}/><stop offset="95%" stopColor="#56dce9" stopOpacity={0}/></linearGradient></defs>
          <CartesianGrid stroke="#ffffff" strokeOpacity={.07} vertical={false}/><XAxis dataKey="date" tickFormatter={(value: string) => value.slice(5)} axisLine={false} tickLine={false} tick={{ fill: "#8291a8", fontSize: 10 }}/><YAxis axisLine={false} tickLine={false} tick={{ fill: "#8291a8", fontSize: 10 }}/><Tooltip contentStyle={{ background: "#111b2b", border: "1px solid #2a3a50", borderRadius: 10, color: "#fff" }}/><Area type="monotone" dataKey="value" name={reportKind === "performance" ? "Tasks completed" : reportKind === "territory" ? "Routes planned" : "Attendance events"} stroke="#a78bfa" fill="url(#reportVisitsFill)"/>
        </AreaChart></ResponsiveContainer></div> : <div className="report-empty">No trend points were returned for this period.</div>}
      </article>
      {analytics.data.details?.map((table) => (
        <article className="report-panel" key={table.title}>
          <div className="report-panel-heading"><div><h2>{table.title}</h2><p>Server-calculated, tenant- and branch-scoped results.</p></div><Users size={17}/></div>
          {table.rows.length === 0 ? <div className="report-empty">No breakdown rows were returned for this period.</div> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
                <thead><tr>{table.columns.map((column) => <th key={column.key} style={{ padding: "10px 12px", textAlign: "left", borderBottom: "1px solid var(--border, #334155)", whiteSpace: "nowrap" }}>{column.label}</th>)}</tr></thead>
                <tbody>{table.rows.map((row, index) => (
                  <tr key={String(row.employeeCode ?? row.territoryName ?? index)}>
                    {table.columns.map((column) => <td key={column.key} style={{ padding: "10px 12px", borderBottom: "1px solid var(--border, #334155)", whiteSpace: "nowrap" }}>{typeof row[column.key] === "number" ? Number(row[column.key]).toLocaleString("en-IN") : String(row[column.key] ?? "—")}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </article>
      ))}
    </> : <div className="report-panel report-empty"><BarChart3 size={22}/><strong>No analytics available</strong><span>The reporting API did not return data for this period.</span></div>}
    <p className="report-footnote"><ShieldCheck size={14}/> Reports use backend overview, attendance, CRM, visit, task-performance and territory endpoints. CSV exports are generated server-side with tenant and branch permission checks.</p>
  </section>;
}
