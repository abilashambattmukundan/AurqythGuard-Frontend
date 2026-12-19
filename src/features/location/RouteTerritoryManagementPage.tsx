import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, MapPin, Plus, RefreshCw, Route as RouteIcon, ShieldCheck, Users } from "lucide-react";
import { api } from "../../lib/api";

type Territory = {
  id: string; name: string; code: string; region?: string; description?: string;
  status?: string; managerName?: string; employeeCount?: number; routeCount?: number;
};
type RouteStop = {
  id: string; sequence: number; customerName: string; address: string;
  latitude?: number; longitude?: number; status?: string; plannedAt?: string;
};
type FieldRoute = {
  id: string; name: string; routeDate: string; territoryId?: string; territoryName?: string;
  assignedEmployeeId?: string; assignedEmployeeName?: string; status: string;
  stops?: RouteStop[]; completedStops?: number;
};
type StopForm = { customerName: string; address: string; latitude: string; longitude: string };
type Collection<T> = { items?: T[]; data?: T[]; results?: T[] };
function rows<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object") {
    const item = value as Collection<T>;
    return item.items ?? item.data ?? item.results ?? [];
  }
  return [];
}
function message(error: unknown): string {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { message?: string; title?: string } } }).response;
    return response?.data?.message ?? response?.data?.title ?? "The request could not be completed.";
  }
  return "The request could not be completed.";
}
const today = () => new Date().toISOString().slice(0, 10);

export default function RouteTerritoryManagementPage({ initialTab = "routes" }: { initialTab?: "routes" | "territories" }) {
  const client = useQueryClient();
  const [tab, setTab] = useState<"routes" | "territories">(initialTab);
  const [territoryForm, setTerritoryForm] = useState({ name: "", code: "", region: "", description: "" });
  const [routeForm, setRouteForm] = useState({ name: "", routeDate: today(), territoryId: "", assignedEmployeeId: "" });
  const [stopForms, setStopForms] = useState<Record<string, StopForm>>({});
  const [error, setError] = useState("");

  const territoriesQuery = useQuery({
    queryKey: ["field-territories"],
    queryFn: async () => rows<Territory>((await api.get("/territories")).data),
  });
  const routesQuery = useQuery({
    queryKey: ["field-routes"],
    queryFn: async () => rows<FieldRoute>((await api.get("/routes")).data),
  });
  const territories = territoriesQuery.data ?? [];
  const routes = routesQuery.data ?? [];
  const activeRoutes = useMemo(() => routes.filter(route => !/cancelled|archived/i.test(route.status)), [routes]);

  const createTerritory = useMutation({
    mutationFn: async () => (await api.post("/territories", {
      name: territoryForm.name.trim(), code: territoryForm.code.trim().toUpperCase(),
      region: territoryForm.region.trim() || null, description: territoryForm.description.trim() || null,
    })).data,
    onSuccess: async () => { setTerritoryForm({ name: "", code: "", region: "", description: "" }); setError(""); await client.invalidateQueries({ queryKey: ["field-territories"] }); },
    onError: e => setError(message(e)),
  });
  const createRoute = useMutation({
    mutationFn: async () => (await api.post("/routes", {
      name: routeForm.name.trim(), routeDate: routeForm.routeDate,
      territoryId: routeForm.territoryId || null, assignedEmployeeId: routeForm.assignedEmployeeId.trim() || null,
    })).data,
    onSuccess: async () => { setRouteForm({ name: "", routeDate: today(), territoryId: "", assignedEmployeeId: "" }); setError(""); await client.invalidateQueries({ queryKey: ["field-routes"] }); },
    onError: e => setError(message(e)),
  });
  const addStop = useMutation({
    mutationFn: async ({ routeId, values }: { routeId: string; values: StopForm }) => {
      const latitude = values.latitude.trim() ? Number(values.latitude) : null;
      const longitude = values.longitude.trim() ? Number(values.longitude) : null;
      if ((latitude === null) !== (longitude === null)) throw new Error("Enter both latitude and longitude, or leave both empty.");
      if (latitude !== null && (latitude < -90 || latitude > 90 || longitude! < -180 || longitude! > 180)) throw new Error("Coordinates are outside valid ranges.");
      return (await api.post(`/routes/${encodeURIComponent(routeId)}/stops`, {
        customerName: values.customerName.trim(), address: values.address.trim(), latitude, longitude,
      })).data;
    },
    onSuccess: async (_data, variables) => { setStopForms(current => ({ ...current, [variables.routeId]: { customerName: "", address: "", latitude: "", longitude: "" } })); setError(""); await client.invalidateQueries({ queryKey: ["field-routes"] }); },
    onError: e => setError(message(e)),
  });
  const assignRoute = useMutation({
    mutationFn: async ({ routeId, employeeId }: { routeId: string; employeeId: string }) =>
      (await api.patch(`/routes/${encodeURIComponent(routeId)}/assignment`, { assignedEmployeeId: employeeId })).data,
    onSuccess: async () => { setError(""); await client.invalidateQueries({ queryKey: ["field-routes"] }); },
    onError: e => setError(message(e)),
  });

  const isLoading = territoriesQuery.isLoading || routesQuery.isLoading;
  const hasError = territoriesQuery.isError || routesQuery.isError;
  return <section className="route-territory-page">
    <header className="rt-heading">
      <div><div className="module-kicker"><RouteIcon size={13}/> FIELD OPERATIONS PLANNING</div><h1>Routes & territories<span>.</span></h1><p>Organise regional coverage, assign field routes and sequence customer visits.</p></div>
      <button className="module-refresh" onClick={() => { territoriesQuery.refetch(); routesQuery.refetch(); }} disabled={isLoading}><RefreshCw size={14}/> Refresh</button>
    </header>
    <div className="rt-stats">
      <article><MapPin/><strong>{territories.length}</strong><span>Territories</span></article>
      <article><RouteIcon/><strong>{activeRoutes.length}</strong><span>Active routes</span></article>
      <article><Users/><strong>{routes.filter(r => r.assignedEmployeeId).length}</strong><span>Assigned routes</span></article>
      <article><ShieldCheck/><strong>{routes.reduce((sum, r) => sum + (r.completedStops ?? (r.stops ?? []).filter(s => /complete|verified/i.test(s.status ?? "")).length), 0)}</strong><span>Completed stops</span></article>
    </div>
    <nav className="rt-tabs" aria-label="Route and territory sections">
      <button className={tab === "routes" ? "active" : ""} onClick={() => setTab("routes")}>Route planning</button>
      <button className={tab === "territories" ? "active" : ""} onClick={() => setTab("territories")}>Territory management</button>
    </nav>
    {error && <div className="rt-error" role="alert"><AlertTriangle size={15}/>{error}<button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}
    {isLoading ? <div className="platform-loading">Loading route and territory records…</div> : hasError ? <div className="rt-empty"><AlertTriangle/><strong>Field planning data unavailable</strong><span>{message(territoriesQuery.error ?? routesQuery.error)} Check the backend API connection and your permissions.</span><button className="module-refresh" onClick={() => { territoriesQuery.refetch(); routesQuery.refetch(); }}>Retry</button></div> : tab === "territories" ? <div className="rt-grid">
      <form className="rt-form" onSubmit={event => { event.preventDefault(); createTerritory.mutate(); }}>
        <div className="rt-form-title"><div><span>NEW TERRITORY</span><h2>Create a territory</h2></div><Plus/></div>
        <label>Territory name<input required maxLength={120} value={territoryForm.name} onChange={e => setTerritoryForm(v => ({ ...v, name: e.target.value }))} placeholder="North Kerala Region"/></label>
        <label>Territory code<input required maxLength={24} value={territoryForm.code} onChange={e => setTerritoryForm(v => ({ ...v, code: e.target.value }))} placeholder="NKR-01"/></label>
        <label>Region / coverage<input maxLength={120} value={territoryForm.region} onChange={e => setTerritoryForm(v => ({ ...v, region: e.target.value }))} placeholder="Kozhikode, Wayanad…"/></label>
        <label>Description<textarea maxLength={500} rows={3} value={territoryForm.description} onChange={e => setTerritoryForm(v => ({ ...v, description: e.target.value }))} placeholder="Coverage notes and operating boundaries"/></label>
        <button className="rt-primary" disabled={createTerritory.isPending || !territoryForm.name.trim() || !territoryForm.code.trim()}>{createTerritory.isPending ? "Creating…" : "Create territory"}</button>
      </form>
      <div className="rt-records"><div className="rt-section-title"><div><span>REGIONAL COVERAGE</span><h2>Territories</h2></div><span>{territories.length} records</span></div>
        {territories.length === 0 ? <div className="rt-empty">No territories have been created for your permitted organisation scope.</div> : territories.map(t => <article className="rt-territory" key={t.id}><div className="rt-territory-icon"><MapPin/></div><div className="rt-territory-main"><strong>{t.name}</strong><span>{t.code} · {t.region || "Region not specified"}</span>{t.description && <p>{t.description}</p>}</div><div className="rt-territory-meta"><b>{t.employeeCount ?? 0}</b><span>Employees</span><b>{t.routeCount ?? 0}</b><span>Routes</span></div><i className={/active/i.test(t.status ?? "active") ? "rt-status-on" : "rt-status-off"}/></article>)}
      </div>
    </div> : <div className="rt-grid">
      <form className="rt-form" onSubmit={event => { event.preventDefault(); createRoute.mutate(); }}>
        <div className="rt-form-title"><div><span>DAILY FIELD PLAN</span><h2>Create a route</h2></div><Plus/></div>
        <label>Route name<input required maxLength={120} value={routeForm.name} onChange={e => setRouteForm(v => ({ ...v, name: e.target.value }))} placeholder="Kozhikode customer visits"/></label>
        <label>Route date<input type="date" required value={routeForm.routeDate} onChange={e => setRouteForm(v => ({ ...v, routeDate: e.target.value }))}/></label>
        <label>Territory<select value={routeForm.territoryId} onChange={e => setRouteForm(v => ({ ...v, territoryId: e.target.value }))}><option value="">Select territory (optional)</option>{territories.map(t => <option key={t.id} value={t.id}>{t.name} · {t.code}</option>)}</select></label>
        <label>Assigned employee ID<input value={routeForm.assignedEmployeeId} onChange={e => setRouteForm(v => ({ ...v, assignedEmployeeId: e.target.value }))} placeholder="Employee ID (optional)"/></label>
        <button className="rt-primary" disabled={createRoute.isPending || !routeForm.name.trim()}>{createRoute.isPending ? "Creating…" : "Create route"}</button>
      </form>
      <div className="rt-records"><div className="rt-section-title"><div><span>FIELD SCHEDULE</span><h2>Planned routes</h2></div><span>{routes.length} records</span></div>
        {routes.length === 0 ? <div className="rt-empty">No routes returned for your permitted organisation scope.</div> : routes.map(route => {
          const stopForm = stopForms[route.id] ?? { customerName: "", address: "", latitude: "", longitude: "" };
          const stops = [...(route.stops ?? [])].sort((a, b) => a.sequence - b.sequence);
          return <article className="rt-route" key={route.id}>
            <div className="rt-route-head"><div><strong>{route.name}</strong><span><CalendarDays size={12}/> {new Date(route.routeDate).toLocaleDateString()} · {route.territoryName ?? "Unassigned territory"}</span></div><span className="rt-route-status">{route.status}</span></div>
            <div className="rt-route-assignment"><Users size={14}/>{route.assignedEmployeeName ?? route.assignedEmployeeId ?? "Not assigned"}<span>{stops.length} stops</span></div>
            {!route.assignedEmployeeId && <form className="rt-inline-form" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); const employeeId = String(data.get("employeeId") ?? "").trim(); if (employeeId) assignRoute.mutate({ routeId: route.id, employeeId }); }}><input name="employeeId" aria-label="Employee ID" placeholder="Employee ID to assign" required/><button disabled={assignRoute.isPending}>Assign</button></form>}
            <ol className="rt-stop-list">{stops.map(stop => <li key={stop.id}><span className="rt-stop-number">{stop.sequence}</span><div><strong>{stop.customerName}</strong><span>{stop.address}</span>{stop.latitude !== undefined && stop.longitude !== undefined && <small>{stop.latitude.toFixed(5)}, {stop.longitude.toFixed(5)}</small>}</div><i>{stop.status ?? "Planned"}</i></li>)}</ol>
            <form className="rt-add-stop" onSubmit={e => { e.preventDefault(); addStop.mutate({ routeId: route.id, values: stopForm }); }}>
              <strong>Add customer stop</strong><div className="rt-stop-fields"><input required aria-label="Customer name" placeholder="Customer / location" value={stopForm.customerName} onChange={e => setStopForms(v => ({ ...v, [route.id]: { ...stopForm, customerName: e.target.value } }))}/><input required aria-label="Address" placeholder="Address" value={stopForm.address} onChange={e => setStopForms(v => ({ ...v, [route.id]: { ...stopForm, address: e.target.value } }))}/><input aria-label="Latitude" placeholder="Latitude" inputMode="decimal" value={stopForm.latitude} onChange={e => setStopForms(v => ({ ...v, [route.id]: { ...stopForm, latitude: e.target.value } }))}/><input aria-label="Longitude" placeholder="Longitude" inputMode="decimal" value={stopForm.longitude} onChange={e => setStopForms(v => ({ ...v, [route.id]: { ...stopForm, longitude: e.target.value } }))}/></div><button disabled={addStop.isPending || !stopForm.customerName.trim() || !stopForm.address.trim()}><Plus size={13}/> Add stop</button>
            </form>
          </article>;
        })}
      </div>
    </div>}
    <footer className="rt-privacy"><ShieldCheck size={14}/> Route assignments and customer stops are tenant-scoped. GPS collection must remain limited to disclosed, authorised work activity; this interface does not enable continuous background tracking.</footer>
  </section>;
}
