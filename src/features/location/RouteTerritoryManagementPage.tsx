import { useMemo, useState } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, MapPin, Plus, RefreshCw, Route as RouteIcon, ShieldCheck, Users } from "lucide-react";
import { api } from "../../lib/api";

type Branch = { id: string; name: string; code: string; };
type Employee = {
  id: string; employeeCode: string; firstName: string; lastName: string;
  email: string; branchId: string; status: string;
};
type Territory = {
  id: string; branchId: string; name: string; code: string; description?: string;
  status?: string; isActive?: boolean; managerName?: string; employeeCount?: number; routeCount?: number;
};
type RouteStop = {
  id: string; sequence: number; title: string; address: string;
  latitude: number; longitude: number; status?: string; plannedArrival?: string;
};
type FieldRoute = {
  id: string; name: string; plannedDate: string; branchId: string;
  territoryId?: string; employeeId: string; status: string;
};
type StopForm = { title: string; address: string; latitude: string; longitude: string };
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
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { message?: string; title?: string } } }).response;
    return response?.data?.message ?? response?.data?.title ?? "The request could not be completed.";
  }
  return "The request could not be completed.";
}
const today = () => new Date().toISOString().slice(0, 10);
const emptyStop = (): StopForm => ({ title: "", address: "", latitude: "", longitude: "" });

export default function RouteTerritoryManagementPage({ initialTab = "routes" }: { initialTab?: "routes" | "territories" }) {
  const client = useQueryClient();
  const [tab, setTab] = useState<"routes" | "territories">(initialTab);
  const [territoryForm, setTerritoryForm] = useState({ branchId: "", name: "", code: "", description: "" });
  const [routeForm, setRouteForm] = useState({ branchId: "", name: "", plannedDate: today(), territoryId: "", employeeId: "" });
  const [stopForms, setStopForms] = useState<Record<string, StopForm>>({});
  const [error, setError] = useState("");

  const branchesQuery = useQuery({
    queryKey: ["field-planning-branches"],
    queryFn: async () => rows<Branch>((await api.get("/branches")).data),
  });
  const employeesQuery = useQuery({
    queryKey: ["field-planning-employees"],
    queryFn: async () => {
      const pageSize = 100;
      const first = (await api.get("/employees", { params: { page: 1, pageSize } })).data as {
        items?: Employee[]; total?: number;
      };
      const result = [...(first.items ?? [])];
      const pageCount = Math.ceil((first.total ?? result.length) / pageSize);
      for (let page = 2; page <= pageCount; page += 1) {
        const response = await api.get("/employees", { params: { page, pageSize } });
        result.push(...rows<Employee>(response.data));
      }
      return result;
    },
  });
  const territoriesQuery = useQuery({
    queryKey: ["field-territories"],
    queryFn: async () => rows<Territory>((await api.get("/territories")).data),
  });
  const routesQuery = useQuery({
    queryKey: ["field-routes"],
    queryFn: async () => rows<FieldRoute>((await api.get("/routes")).data),
  });

  const branches = branchesQuery.data ?? [];
  const employees = employeesQuery.data ?? [];
  const territories = territoriesQuery.data ?? [];
  const routes = routesQuery.data ?? [];
  const stopQueries = useQueries({
    queries: routes.map(route => ({
      queryKey: ["field-route-stops", route.id],
      queryFn: async () => rows<RouteStop>((await api.get(`/routes/${encodeURIComponent(route.id)}/stops`)).data),
      staleTime: 30_000,
    })),
  });
  const stopsByRoute = useMemo(() => {
    const result: Record<string, RouteStop[]> = {};
    routes.forEach((route, index) => { result[route.id] = stopQueries[index]?.data ?? []; });
    return result;
  }, [routes, stopQueries]);
  const activeRoutes = routes.filter(route => !/cancelled|archived|completed/i.test(route.status));
  const selectedTerritories = territories.filter(t => !routeForm.branchId || t.branchId === routeForm.branchId);
  const selectedEmployees = employees.filter(e => !routeForm.branchId || e.branchId === routeForm.branchId);

  const createTerritory = useMutation({
    mutationFn: async () => {
      if (!territoryForm.branchId) throw new Error("Select a branch.");
      return (await api.post("/territories", {
        branchId: territoryForm.branchId,
        name: territoryForm.name.trim(),
        code: territoryForm.code.trim().toUpperCase(),
        description: territoryForm.description.trim(),
      })).data;
    },
    onSuccess: async () => {
      setTerritoryForm({ branchId: "", name: "", code: "", description: "" });
      setError("");
      await client.invalidateQueries({ queryKey: ["field-territories"] });
    },
    onError: e => setError(message(e)),
  });

  const createRoute = useMutation({
    mutationFn: async () => {
      if (!routeForm.branchId) throw new Error("Select a branch.");
      if (!routeForm.employeeId) throw new Error("Select an employee.");
      return (await api.post("/routes", {
        branchId: routeForm.branchId,
        employeeId: routeForm.employeeId,
        territoryId: routeForm.territoryId || null,
        name: routeForm.name.trim(),
        plannedDate: routeForm.plannedDate,
      })).data;
    },
    onSuccess: async () => {
      setRouteForm({ branchId: "", name: "", plannedDate: today(), territoryId: "", employeeId: "" });
      setError("");
      await client.invalidateQueries({ queryKey: ["field-routes"] });
    },
    onError: e => setError(message(e)),
  });

  const deactivateTerritory = useMutation({
    mutationFn: async (territoryId: string) =>
      api.post(`/territories/${encodeURIComponent(territoryId)}/deactivate`),
    onSuccess: async () => {
      setError("");
      await client.invalidateQueries({ queryKey: ["field-territories"] });
    },
    onError: e => setError(message(e)),
  });

  const changeRouteState = useMutation({
    mutationFn: async ({ routeId, action }: { routeId: string; action: "publish" | "start" | "complete" | "cancel" }) =>
      api.patch(`/routes/${encodeURIComponent(routeId)}/state`, { action }),
    onSuccess: async (_data, variables) => {
      setError("");
      await Promise.all([
        client.invalidateQueries({ queryKey: ["field-routes"] }),
        client.invalidateQueries({ queryKey: ["field-route-stops", variables.routeId] }),
      ]);
    },
    onError: e => setError(message(e)),
  });

  const changeStopState = useMutation({
    mutationFn: async ({ routeId, stopId, action }: { routeId: string; stopId: string; action: "arrive" | "complete" | "skip" }) =>
      api.patch(`/routes/${encodeURIComponent(routeId)}/stops/${encodeURIComponent(stopId)}/state`, { action }),
    onSuccess: async (_data, variables) => {
      setError("");
      await Promise.all([
        client.invalidateQueries({ queryKey: ["field-route-stops", variables.routeId] }),
        client.invalidateQueries({ queryKey: ["field-routes"] }),
      ]);
    },
    onError: e => setError(message(e)),
  });

  const addStop = useMutation({
    mutationFn: async ({ routeId, values, sequence }: { routeId: string; values: StopForm; sequence: number }) => {
      const latitude = Number(values.latitude);
      const longitude = Number(values.longitude);
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error("Enter a valid latitude between -90 and 90.");
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error("Enter a valid longitude between -180 and 180.");
      return (await api.post(`/routes/${encodeURIComponent(routeId)}/stops`, {
        sequence,
        title: values.title.trim(),
        address: values.address.trim(),
        latitude,
        longitude,
      })).data;
    },
    onSuccess: async (_data, variables) => {
      setStopForms(current => ({ ...current, [variables.routeId]: emptyStop() }));
      setError("");
      await Promise.all([
        client.invalidateQueries({ queryKey: ["field-route-stops", variables.routeId] }),
        client.invalidateQueries({ queryKey: ["field-routes"] }),
      ]);
    },
    onError: e => setError(message(e)),
  });

  const isLoading = branchesQuery.isLoading || employeesQuery.isLoading || territoriesQuery.isLoading || routesQuery.isLoading;
  const hasError = branchesQuery.isError || employeesQuery.isError || territoriesQuery.isError || routesQuery.isError;
  const completedStops = Object.values(stopsByRoute).flat().filter(stop => /complete|verified/i.test(stop.status ?? "")).length;

  return <section className="route-territory-page">
    <header className="rt-heading">
      <div><div className="module-kicker"><RouteIcon size={13}/> FIELD OPERATIONS PLANNING</div><h1>Routes & territories<span>.</span></h1><p>Organise regional coverage, assign field routes and sequence customer visits.</p></div>
      <button className="module-refresh" onClick={() => { branchesQuery.refetch(); employeesQuery.refetch(); territoriesQuery.refetch(); routesQuery.refetch(); }} disabled={isLoading}><RefreshCw size={14}/> Refresh</button>
    </header>
    <div className="rt-stats">
      <article><MapPin/><strong>{territories.length}</strong><span>Territories</span></article>
      <article><RouteIcon/><strong>{activeRoutes.length}</strong><span>Active routes</span></article>
      <article><Users/><strong>{routes.filter(r => !!r.employeeId).length}</strong><span>Assigned routes</span></article>
      <article><ShieldCheck/><strong>{completedStops}</strong><span>Completed stops</span></article>
    </div>
    <nav className="rt-tabs" aria-label="Route and territory sections">
      <button className={tab === "routes" ? "active" : ""} onClick={() => setTab("routes")}>Route planning</button>
      <button className={tab === "territories" ? "active" : ""} onClick={() => setTab("territories")}>Territory management</button>
    </nav>
    {error && <div className="rt-error" role="alert"><AlertTriangle size={15}/>{error}<button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}
    {isLoading ? <div className="platform-loading">Loading route and territory records…</div> : hasError ? <div className="rt-empty"><AlertTriangle/><strong>Field planning data unavailable</strong><span>{message(branchesQuery.error ?? employeesQuery.error ?? territoriesQuery.error ?? routesQuery.error)} Check the backend API connection and your permissions.</span><button className="module-refresh" onClick={() => { branchesQuery.refetch(); employeesQuery.refetch(); territoriesQuery.refetch(); routesQuery.refetch(); }}>Retry</button></div> : tab === "territories" ? <div className="rt-grid">
      <form className="rt-form" onSubmit={event => { event.preventDefault(); createTerritory.mutate(); }}>
        <div className="rt-form-title"><div><span>NEW TERRITORY</span><h2>Create a territory</h2></div><Plus/></div>
        <label>Branch<select required value={territoryForm.branchId} onChange={e => setTerritoryForm(v => ({ ...v, branchId: e.target.value }))}><option value="">Select branch</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name} · {b.code}</option>)}</select></label>
        <label>Territory name<input required maxLength={120} value={territoryForm.name} onChange={e => setTerritoryForm(v => ({ ...v, name: e.target.value }))} placeholder="North Kerala Region"/></label>
        <label>Territory code<input required maxLength={24} value={territoryForm.code} onChange={e => setTerritoryForm(v => ({ ...v, code: e.target.value }))} placeholder="NKR-01"/></label>
        <label>Description<textarea maxLength={500} rows={3} value={territoryForm.description} onChange={e => setTerritoryForm(v => ({ ...v, description: e.target.value }))} placeholder="Coverage notes and operating boundaries"/></label>
        <button className="rt-primary" disabled={createTerritory.isPending || !territoryForm.branchId || !territoryForm.name.trim() || !territoryForm.code.trim()}>{createTerritory.isPending ? "Creating…" : "Create territory"}</button>
      </form>
      <div className="rt-records"><div className="rt-section-title"><div><span>REGIONAL COVERAGE</span><h2>Territories</h2></div><span>{territories.length} records</span></div>
        {territories.length === 0 ? <div className="rt-empty">No territories have been created for your permitted organisation scope.</div> : territories.map(t => <article className="rt-territory" key={t.id}><div className="rt-territory-icon"><MapPin/></div><div className="rt-territory-main"><strong>{t.name}</strong><span>{t.code} · {branches.find(b => b.id === t.branchId)?.name ?? "Branch"}</span>{t.description && <p>{t.description}</p>}</div><div className="rt-territory-meta"><b>{t.employeeCount ?? 0}</b><span>Employees</span><b>{t.routeCount ?? 0}</b><span>Routes</span></div><span className={t.isActive ? "rt-status-on" : "rt-status-off"}>{t.isActive ? "Active" : "Inactive"}</span>{t.isActive && <button type="button" className="module-refresh" disabled={deactivateTerritory.isPending} onClick={() => { if (window.confirm(`Deactivate territory ${t.name}? Existing route history will be retained.`)) deactivateTerritory.mutate(t.id); }}>Deactivate</button>}</article>)}
      </div>
    </div> : <div className="rt-grid">
      <form className="rt-form" onSubmit={event => { event.preventDefault(); createRoute.mutate(); }}>
        <div className="rt-form-title"><div><span>DAILY FIELD PLAN</span><h2>Create a route</h2></div><Plus/></div>
        <label>Branch<select required value={routeForm.branchId} onChange={e => setRouteForm(v => ({ ...v, branchId: e.target.value, territoryId: "", employeeId: "" }))}><option value="">Select branch</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name} · {b.code}</option>)}</select></label>
        <label>Route name<input required maxLength={120} value={routeForm.name} onChange={e => setRouteForm(v => ({ ...v, name: e.target.value }))} placeholder="Kozhikode customer visits"/></label>
        <label>Route date<input type="date" required value={routeForm.plannedDate} onChange={e => setRouteForm(v => ({ ...v, plannedDate: e.target.value }))}/></label>
        <label>Territory<select value={routeForm.territoryId} onChange={e => setRouteForm(v => ({ ...v, territoryId: e.target.value }))}><option value="">Select territory (optional)</option>{selectedTerritories.map(t => <option key={t.id} value={t.id}>{t.name} · {t.code}</option>)}</select></label>
        <label>Assigned employee<select required value={routeForm.employeeId} onChange={e => setRouteForm(v => ({ ...v, employeeId: e.target.value }))}><option value="">Select employee</option>{selectedEmployees.map(employee => <option key={employee.id} value={employee.id}>{employee.firstName} {employee.lastName} · {employee.employeeCode}</option>)}</select></label>
        <button className="rt-primary" disabled={createRoute.isPending || !routeForm.branchId || !routeForm.employeeId || !routeForm.name.trim()}>{createRoute.isPending ? "Creating…" : "Create route"}</button>
      </form>
      <div className="rt-records"><div className="rt-section-title"><div><span>FIELD SCHEDULE</span><h2>Planned routes</h2></div><span>{routes.length} records</span></div>
        {routes.length === 0 ? <div className="rt-empty">No routes returned for your permitted organisation scope.</div> : routes.map(route => {
          const stops = [...(stopsByRoute[route.id] ?? [])].sort((a, b) => a.sequence - b.sequence);
          const employee = employees.find(e => e.id === route.employeeId);
          const territory = territories.find(t => t.id === route.territoryId);
          const stopForm = stopForms[route.id] ?? emptyStop();
          return <article className="rt-route" key={route.id}>
            <div className="rt-route-head"><div><strong>{route.name}</strong><span><CalendarDays size={12}/> {route.plannedDate ? new Date(route.plannedDate).toLocaleDateString() : "Date not set"} · {territory?.name ?? "Unassigned territory"}</span></div><span className="rt-route-status">{route.status}</span></div>
            <div className="rt-route-assignment"><Users size={14}/>{employee ? `${employee.firstName} ${employee.lastName}` : route.employeeId || "Employee details unavailable"}<span>{stopQueries[routes.indexOf(route)]?.isLoading ? "Loading stops…" : `${stops.length} stops`}</span></div>
            <div className="rt-route-actions">
              {route.status === "Draft" && <button type="button" className="module-refresh" disabled={changeRouteState.isPending || stops.length === 0} onClick={() => changeRouteState.mutate({ routeId: route.id, action: "publish" })}>Publish</button>}
              {route.status === "Published" && <button type="button" className="module-refresh" disabled={changeRouteState.isPending} onClick={() => changeRouteState.mutate({ routeId: route.id, action: "start" })}>Start route</button>}
              {route.status === "InProgress" && <button type="button" className="module-refresh" disabled={changeRouteState.isPending || stops.some(s => !/completed|skipped/i.test(s.status ?? ""))} onClick={() => changeRouteState.mutate({ routeId: route.id, action: "complete" })}>Complete route</button>}
              {!/completed|cancelled/i.test(route.status) && <button type="button" className="module-refresh" disabled={changeRouteState.isPending} onClick={() => { if (window.confirm(`Cancel route ${route.name}?`)) changeRouteState.mutate({ routeId: route.id, action: "cancel" }); }}>Cancel route</button>}
            </div>
            <ol className="rt-stop-list">{stops.map(stop => <li key={stop.id}><span className="rt-stop-number">{stop.sequence}</span><div><strong>{stop.title}</strong><span>{stop.address}</span><small>{stop.latitude.toFixed(5)}, {stop.longitude.toFixed(5)}</small></div><i>{stop.status ?? "Planned"}</i><div className="rt-stop-actions">{stop.status === "Pending" && <button type="button" onClick={() => changeStopState.mutate({ routeId: route.id, stopId: stop.id, action: "arrive" })} disabled={changeStopState.isPending}>Arrive</button>}{stop.status === "Arrived" && <button type="button" onClick={() => changeStopState.mutate({ routeId: route.id, stopId: stop.id, action: "complete" })} disabled={changeStopState.isPending}>Complete</button>}{!["Completed","Skipped"].includes(stop.status ?? "") && <button type="button" onClick={() => changeStopState.mutate({ routeId: route.id, stopId: stop.id, action: "skip" })} disabled={changeStopState.isPending}>Skip</button>}</div></li>)}</ol>
            <form className="rt-add-stop" onSubmit={e => { e.preventDefault(); addStop.mutate({ routeId: route.id, values: stopForm, sequence: Math.max(0, ...stops.map(stop => stop.sequence)) + 1 }); }}>
              <strong>Add customer stop</strong><div className="rt-stop-fields"><input required aria-label="Stop title" placeholder="Customer / location" value={stopForm.title} onChange={e => setStopForms(v => ({ ...v, [route.id]: { ...stopForm, title: e.target.value } }))}/><input required aria-label="Address" placeholder="Address" value={stopForm.address} onChange={e => setStopForms(v => ({ ...v, [route.id]: { ...stopForm, address: e.target.value } }))}/><input required aria-label="Latitude" placeholder="Latitude" inputMode="decimal" value={stopForm.latitude} onChange={e => setStopForms(v => ({ ...v, [route.id]: { ...stopForm, latitude: e.target.value } }))}/><input required aria-label="Longitude" placeholder="Longitude" inputMode="decimal" value={stopForm.longitude} onChange={e => setStopForms(v => ({ ...v, [route.id]: { ...stopForm, longitude: e.target.value } }))}/></div><button disabled={addStop.isPending || !stopForm.title.trim() || !stopForm.address.trim() || !stopForm.latitude.trim() || !stopForm.longitude.trim()}><Plus size={13}/> Add stop</button>
            </form>
          </article>;
        })}
      </div>
    </div>}
    <footer className="rt-privacy"><ShieldCheck size={14}/> Route assignments and customer stops are tenant-scoped. GPS collection must remain limited to disclosed, authorised work activity; this interface does not enable continuous background tracking.</footer>
  </section>;
}
