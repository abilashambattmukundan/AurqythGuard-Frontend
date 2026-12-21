import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock3, ShieldAlert } from "lucide-react";
import { api } from "../../lib/api";

type Geofence = {
  id: string; branchId: string; branchName: string; alertEnabled: boolean;
  alertMinimumOutsideMeters: number; alertCooldownMinutes: number;
};
type GeofenceAlert = {
  id: string; branchId: string; employeeId: string; observedAt: string;
  distanceOutsideMeters: number; status: "Open" | "Acknowledged" | "Resolved";
  acknowledgedAt?: string | null; resolvedAt?: string | null; resolutionNote?: string | null;
};
function items<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object" && Array.isArray((value as { items?: unknown }).items))
    return (value as { items: T[] }).items;
  return [];
}
function errorText(error: unknown): string {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { status?: number; data?: { message?: string; title?: string } } }).response;
    if (response?.status === 403) return "Your account does not have permission to manage geofence alert policies or review alerts.";
    return response?.data?.message ?? response?.data?.title ?? "The geofence alert request failed.";
  }
  return error instanceof Error ? error.message : "The geofence alert request failed.";
}

export default function GeofenceAlertsPanel() {
  const client = useQueryClient();
  const fencesQuery = useQuery({
    queryKey: ["geofence-alert-fences"],
    queryFn: async () => items<Geofence>((await api.get("/geofences")).data),
  });
  const alertsQuery = useQuery({
    queryKey: ["geofence-alerts"],
    queryFn: async () => items<GeofenceAlert>((await api.get("/geofences/alerts", { params: { page: 1, pageSize: 50 } })).data),
    refetchInterval: 30_000,
  });
  const fences = fencesQuery.data ?? [];
  const [branchId, setBranchId] = useState("");
  const selectedFence = fences.find(fence => fence.branchId === branchId) ?? fences[0];
  const [enabled, setEnabled] = useState(false);
  const [minimumOutsideMeters, setMinimumOutsideMeters] = useState("25");
  const [cooldownMinutes, setCooldownMinutes] = useState("30");
  const [notes, setNotes] = useState<Record<string, string>>({});
  useEffect(() => {
    if (selectedFence) {
      setBranchId(selectedFence.branchId);
      setEnabled(selectedFence.alertEnabled);
      setMinimumOutsideMeters(String(selectedFence.alertMinimumOutsideMeters));
      setCooldownMinutes(String(selectedFence.alertCooldownMinutes));
    }
  }, [selectedFence?.branchId, selectedFence?.alertEnabled, selectedFence?.alertMinimumOutsideMeters, selectedFence?.alertCooldownMinutes]);

  const refresh = async () => Promise.all([
    client.invalidateQueries({ queryKey: ["geofence-alert-fences"] }),
    client.invalidateQueries({ queryKey: ["geofence-alerts"] }),
  ]);
  const savePolicy = useMutation({
    mutationFn: async () => {
      if (!selectedFence) throw new Error("Create a branch geofence before configuring alerts.");
      const distance = Number(minimumOutsideMeters);
      const cooldown = Number(cooldownMinutes);
      if (!Number.isFinite(distance) || distance < 0 || distance > 10000) throw new Error("Minimum outside distance must be between 0 and 10,000 metres.");
      if (!Number.isInteger(cooldown) || cooldown < 1 || cooldown > 1440) throw new Error("Cooldown must be between 1 and 1,440 minutes.");
      return api.patch(`/branches/${encodeURIComponent(selectedFence.branchId)}/geofence/alert-policy`, {
        enabled, minimumOutsideMeters: distance, cooldownMinutes: cooldown,
      });
    },
    onSuccess: refresh,
  });
  const acknowledge = useMutation({
    mutationFn: async (alertId: string) => api.post(`/geofences/alerts/${encodeURIComponent(alertId)}/acknowledge`),
    onSuccess: refresh,
  });
  const resolve = useMutation({
    mutationFn: async (alertId: string) => {
      const note = (notes[alertId] ?? "").trim();
      if (!note) throw new Error("Enter a resolution note before resolving an alert.");
      return api.post(`/geofences/alerts/${encodeURIComponent(alertId)}/resolve`, { note });
    },
    onSuccess: async (_result, alertId) => {
      setNotes(current => ({ ...current, [alertId]: "" }));
      await refresh();
    },
  });
  const alerts = (alertsQuery.data ?? []).filter(alert => !branchId || alert.branchId === branchId);

  if (fencesQuery.isLoading) return <section className="investigation-panel"><p className="platform-loading">Loading geofence alert policy…</p></section>;
  if (fencesQuery.isError) return <section className="investigation-panel"><p className="customer-action-error">{errorText(fencesQuery.error)}</p></section>;
  if (fences.length === 0) return <section className="investigation-panel"><h2><ShieldAlert size={15}/> Geofence alerts</h2><p className="platform-loading">Create a branch geofence before configuring breach alerts.</p></section>;

  return <section className="investigation-panel geofence-alert-panel">
    <div className="module-heading">
      <div><div className="module-kicker"><ShieldAlert size={13}/> BRANCH-SCOPED ALERT CONTROL</div><h2>Geofence alerts</h2><p>Alerts are disabled until explicitly enabled. Raw GPS coordinates are not stored in alert records.</p></div>
      <button className="module-refresh" type="button" onClick={() => { fencesQuery.refetch(); alertsQuery.refetch(); }}>Refresh</button>
    </div>
    <form className="investigation-note-form" onSubmit={event => { event.preventDefault(); savePolicy.mutate(); }}>
      <label>Branch geofence
        <select value={selectedFence?.branchId ?? ""} onChange={event => setBranchId(event.target.value)}>
          {fences.map(fence => <option key={fence.id} value={fence.branchId}>{fence.branchName || fence.branchId}</option>)}
        </select>
      </label>
      <label className="checkbox-label"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)}/> Enable breach alerts</label>
      <label>Minimum distance outside boundary (metres)
        <input type="number" min="0" max="10000" step="1" value={minimumOutsideMeters} onChange={event => setMinimumOutsideMeters(event.target.value)}/>
      </label>
      <label>Deduplication cooldown (minutes)
        <input type="number" min="1" max="1440" step="1" value={cooldownMinutes} onChange={event => setCooldownMinutes(event.target.value)}/>
      </label>
      <button className="module-create" disabled={savePolicy.isPending}>{savePolicy.isPending ? "Saving…" : "Save alert policy"}</button>
    </form>
    {(savePolicy.isError || acknowledge.isError || resolve.isError || alertsQuery.isError) &&
      <p className="customer-action-error">{errorText(savePolicy.error ?? acknowledge.error ?? resolve.error ?? alertsQuery.error)}</p>}
    <div className="investigation-subject"><strong>{alerts.length} alerts in this branch</strong><span>Open alerts are deduplicated during the configured cooldown window.</span></div>
    {alertsQuery.isLoading ? <p className="platform-loading">Loading alerts…</p> : alerts.length === 0 ?
      <p className="platform-loading">No geofence breach alerts in this branch.</p> :
      alerts.map(alert => <article className="investigation-evidence" key={alert.id}>
        <strong><AlertTriangle size={14}/> {alert.status} · {Math.round(alert.distanceOutsideMeters)} m outside</strong>
        <span>Employee {alert.employeeId}</span>
        <small><Clock3 size={12}/> {new Date(alert.observedAt).toLocaleString()}</small>
        {alert.status === "Open" && <button className="module-refresh" type="button" disabled={acknowledge.isPending} onClick={() => acknowledge.mutate(alert.id)}><CheckCircle2 size={13}/> Acknowledge</button>}
        {alert.status !== "Resolved" && <form className="investigation-note-form" onSubmit={event => { event.preventDefault(); resolve.mutate(alert.id); }}>
          <label>Resolution note<textarea required maxLength={1000} value={notes[alert.id] ?? ""} onChange={event => setNotes(current => ({ ...current, [alert.id]: event.target.value }))}/></label>
          <button className="module-create" disabled={resolve.isPending || !(notes[alert.id] ?? "").trim()}>Resolve alert</button>
        </form>}
        {alert.resolutionNote && <small>Resolution: {alert.resolutionNote}</small>}
      </article>)}
  </section>;
}
