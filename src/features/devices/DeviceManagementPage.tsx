import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Clock3, Fingerprint, Laptop, RefreshCw, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { api } from "../../lib/api";

type Device = Record<string, unknown> & {
  id: string;
  employeeName?: string;
  deviceId?: string;
  platform?: string;
  status?: string;
  lastSeenAt?: string;
};
type Session = {
  id: string;
  deviceId?: string | null;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt?: string;
  expiresAt?: string;
  revokedAt?: string | null;
  isActive: boolean;
};
function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const value = data as { items?: unknown; data?: unknown };
    if (Array.isArray(value.items)) return value.items as T[];
    if (Array.isArray(value.data)) return value.data as T[];
  }
  return [];
}
function value(input: unknown) {
  return input === undefined || input === null || input === "" ? "—" : String(input);
}
function dateValue(input?: string) {
  if (!input) return "—";
  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}
export default function DeviceManagementPage() {
  const client = useQueryClient();
  const devicesQuery = useQuery({
    queryKey: ["employee-devices"],
    queryFn: async () => {
      const response = await api.get("/devices");
      return listOf<Device>(response.data);
    },
  });
  const sessionsQuery = useQuery({
    queryKey: ["identity-sessions"],
    queryFn: async () => {
      const response = await api.get("/identity/sessions");
      return listOf<Session>(response.data);
    },
  });
  const revokeDevice = useMutation({
    mutationFn: async (id: string) => api.delete("/devices/" + encodeURIComponent(id)),
    onSuccess: () => client.invalidateQueries({ queryKey: ["employee-devices"] }),
  });
  const revokeSession = useMutation({
    mutationFn: async (id: string) => api.delete("/identity/sessions/" + encodeURIComponent(id)),
    onSuccess: () => client.invalidateQueries({ queryKey: ["identity-sessions"] }),
  });
  const revokeAllSessions = useMutation({
    mutationFn: async () => api.post("/identity/sessions/revoke-all"),
    onSuccess: () => client.invalidateQueries({ queryKey: ["identity-sessions"] }),
  });
  const devices = devicesQuery.data ?? [];
  const sessions = sessionsQuery.data ?? [];

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-kicker"><Fingerprint size={13} /> DEVICE TRUST & ACCESS CONTROL</div>
          <h1>Devices and sessions<span>.</span></h1>
          <p>Review registered employee devices and sign-in sessions. Revoke access if a device is lost or a session is no longer trusted.</p>
        </div>
        <button className="module-refresh" onClick={() => { void devicesQuery.refetch(); void sessionsQuery.refetch(); }} disabled={devicesQuery.isFetching || sessionsQuery.isFetching}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="device-security-note">
        <ShieldCheck size={16} />
        <span>Session history shows device and network metadata only. Raw refresh tokens are never returned. Revoking a session prevents future refresh; an already-issued access token remains valid until it expires.</span>
      </div>

      <section>
        <div className="module-section-heading">
          <div><h2>Registered devices</h2><p>Device trust and registration status.</p></div>
        </div>
        {devicesQuery.isLoading ? <div className="module-skeleton">{[1, 2, 3].map(n => <i key={n} />)}</div>
          : devicesQuery.isError ? <div className="module-empty"><AlertTriangle size={20} /><h2>Device records unavailable</h2><p>Check the device security API and your access permissions.</p><button className="module-refresh" onClick={() => devicesQuery.refetch()}>Retry</button></div>
          : devices.length === 0 ? <div className="module-empty"><Smartphone size={22} /><h2>No registered devices</h2><p>Registered employee devices will appear here.</p></div>
          : <div className="device-grid">{devices.map(device => {
            const id = value(device.id);
            const deviceId = value(device.deviceId);
            const status = value(device.status);
            const active = /active/i.test(status);
            return <article className="device-card" key={id}>
              <div className="device-card-head"><div className="device-icon">{/android|ios|mobile/i.test(value(device.platform)) ? <Smartphone size={19} /> : <Laptop size={19} />}</div><span className={`device-status ${active ? "trusted" : "revoked"}`}>{status}</span></div>
              <h3>{deviceId}</h3><p>{value(device.employeeName ?? device.employeeId)}</p>
              <div className="device-meta"><span>{value(device.platform)}</span><span>Last seen {dateValue(device.lastSeenAt)}</span></div>
              {active && <div className="device-actions"><button className="device-revoke" disabled={revokeDevice.isPending} onClick={() => { if (window.confirm("Revoke this device? The device will no longer be trusted.")) revokeDevice.mutate(deviceId); }}><XCircle size={13} /> Revoke device</button></div>}
            </article>;
          })}</div>}
        {revokeDevice.isError && <div className="customer-action-error">Device revocation failed. Verify your access permissions.</div>}
        {revokeDevice.isSuccess && <div className="customer-action-success">Device access revoked.</div>}
      </section>

      <section className="mt-8">
        <div className="module-section-heading">
          <div><h2>Sign-in sessions</h2><p>Recent refresh-token sessions for your account, including revoked and expired entries.</p></div>
          {sessions.some(session => session.isActive) && <button className="device-revoke" disabled={revokeAllSessions.isPending} onClick={() => { if (window.confirm("Revoke all active sign-in sessions? You may need to sign in again on every device.")) revokeAllSessions.mutate(); }}><XCircle size={13} /> Revoke all sessions</button>}
        </div>
        {sessionsQuery.isLoading ? <div className="module-skeleton">{[1, 2].map(n => <i key={n} />)}</div>
          : sessionsQuery.isError ? <div className="module-empty"><AlertTriangle size={20} /><h2>Session history unavailable</h2><p>Check the identity session API and your access permissions.</p><button className="module-refresh" onClick={() => sessionsQuery.refetch()}>Retry</button></div>
          : sessions.length === 0 ? <div className="module-empty"><Fingerprint size={22} /><h2>No sign-in sessions found</h2><p>New sign-in sessions will appear here.</p></div>
          : <div className="device-grid">{sessions.map(session => {
            const active = session.isActive && !session.revokedAt && (!session.expiresAt || new Date(session.expiresAt).getTime() > Date.now());
            return <article className="device-card" key={session.id}>
              <div className="device-card-head"><div className="device-icon"><Laptop size={19} /></div><span className={`device-status ${active ? "trusted" : "revoked"}`}>{active ? "Active" : session.revokedAt ? "Revoked" : "Expired"}</span></div>
              <h3>{value(session.deviceId ?? "Unidentified device")}</h3>
              <p>{value(session.userAgent)}</p>
              <div className="device-meta"><span>IP {value(session.ipAddress)}</span><span><Clock3 size={12} /> Signed in {dateValue(session.createdAt)}</span></div>
              <div className="device-meta"><span>Expires {dateValue(session.expiresAt)}</span><span>Revoked {dateValue(session.revokedAt ?? undefined)}</span></div>
              {active && <div className="device-actions"><button className="device-revoke" disabled={revokeSession.isPending} onClick={() => { if (window.confirm("Revoke this sign-in session?")) revokeSession.mutate(session.id); }}><XCircle size={13} /> Revoke session</button></div>}
            </article>;
          })}</div>}
        {revokeSession.isError && <div className="customer-action-error">Session revocation failed. Refresh the session list and try again.</div>}
        {revokeAllSessions.isError && <div className="customer-action-error">Could not revoke all sessions. Refresh and try again.</div>}
        {revokeAllSessions.isSuccess && <div className="customer-action-success">All active sessions were revoked.</div>}
      </section>
    </section>
  );
}
