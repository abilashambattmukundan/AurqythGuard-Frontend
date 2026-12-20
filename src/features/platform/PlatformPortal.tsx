import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowUpRight, Building2, Database, Globe2, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { platformApi } from "../../lib/platformApi";

type Row = Record<string, unknown>;
function rowsOf(value: unknown): Row[] {
  if (Array.isArray(value)) return value as Row[];
  if (value && typeof value === "object") {
    const v = value as { items?: unknown; data?: unknown };
    if (Array.isArray(v.items)) return v.items as Row[];
    if (Array.isArray(v.data)) return v.data as Row[];
  }
  return [];
}
function valueOf(value: unknown, key: string): string {
  if (!value || typeof value !== "object") return "—";
  const v = (value as Row)[key];
  return v === undefined || v === null || v === "" ? "—" : String(v);
}
const cardConfig = [
  ["activeCompanies", "Active companies", Building2],
  ["registeredEmployees", "Registered employees", Users],
  ["availability", "Platform availability", Activity],
  ["eventsProcessed", "Events processed", Database],
] as const;

export default function PlatformPortal({ onNavigate }: { onNavigate: (page: string) => void }) {
  const tenants = useQuery({
    queryKey: ["platform-tenants-preview"],
    queryFn: async () => rowsOf((await platformApi.get("/platform/tenants", { params: { page: 1, pageSize: 4 } })).data),
    retry: false,
  });
  const usage = useQuery({
    queryKey: ["platform-usage-overview"],
    queryFn: async () => (await platformApi.get("/platform/usage")).data as Row,
    retry: false,
  });
  const tenantRows = tenants.data ?? [];
  const usageTotals = usage.data && typeof usage.data.totals === "object" && usage.data.totals !== null
    ? usage.data.totals as Row
    : {};
  const metricValues: Record<(typeof cardConfig)[number][0], string> = {
    activeCompanies: usage.isLoading ? "…" : valueOf(usageTotals, "activeTenants"),
    registeredEmployees: usage.isLoading ? "…" : valueOf(usageTotals, "employees"),
    availability: "Not integrated",
    eventsProcessed: "Not integrated",
  };

  return <div className="platform-portal">
    <div className="platform-hero"><div><div className="platform-kicker"><Globe2 size={14}/> GLOBAL PLATFORM CONTROL</div><h1>Platform command <em>centre.</em></h1><p>Review tenant workspaces and the operational controls currently exposed by the platform API.</p></div><span className="platform-live"><i/> {tenants.isError || usage.isError ? "PLATFORM DATA UNAVAILABLE" : "PLATFORM OVERVIEW"}</span></div>
    <div className="platform-stats">{cardConfig.map(([key, label, Icon]) => <div className="platform-stat" key={key}><div><Icon size={17}/></div><strong>{metricValues[key]}</strong><span>{label}</span><small><ArrowUpRight size={12}/> {key === "availability" || key === "eventsProcessed" ? "Not yet exposed by API" : "From platform usage telemetry"}</small></div>)}</div>
    <div className="platform-grid">
      <section className="platform-card"><div className="platform-card-head"><div><h2>Tenant operations</h2><p>Company workspaces and current subscription state</p></div><button onClick={() => onNavigate("Companies")}>Manage tenants <ArrowUpRight size={13}/></button></div>
        {tenants.isLoading ? <div className="platform-loading">Loading tenant records…</div> : tenants.isError ? <div className="platform-loading">Tenant records could not be loaded. Check platform access and API health.</div> : tenantRows.length === 0 ? <div className="platform-loading">No tenant records are currently available.</div> : tenantRows.map((tenant, index) => {
          const active = tenant.isActive === true;
          const subscription = tenant.subscription;
          return <div className="tenant-row" key={String(tenant.id ?? index)}><div className="tenant-logo"><Building2 size={16}/></div><div><strong>{valueOf(tenant, "name")}</strong><span>{valueOf(subscription, "planName")} · {valueOf(tenant, "employeeCount")} employees</span></div><i className={active ? "green" : "amber"}>{active ? "Active" : "Inactive"}</i></div>;
        })}
      </section>
      <section className="platform-card"><div className="platform-card-head"><div><h2>Trust & infrastructure</h2><p>Operational telemetry integration status</p></div><ShieldCheck size={19}/></div>
        <div className="platform-loading"><strong>Service health telemetry is not integrated.</strong><br/>The backend does not currently expose the platform health endpoint. No synthetic health status is displayed.</div>
        <div className="platform-control"><ShieldCheck size={17}/><div><strong>Platform audit API</strong><span>Available to authorized platform administrators.</span></div><i className="control-ok"/></div>
      </section>
    </div>
    <div className="platform-notice"><ShieldAlert size={17}/><div><strong>Security and audit review</strong><span>Review the platform audit log for recorded administrative actions. Security-event telemetry remains a separate integration.</span></div><button onClick={() => onNavigate("Global audit log")}>Open audit log <ArrowUpRight size={13}/></button></div>
  </div>;
}
