import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Megaphone, Plus, RefreshCw, Target } from "lucide-react";
import { api } from "../../lib/api";

type CampaignStatus = "Draft" | "Scheduled" | "Active" | "Paused" | "Completed" | "Cancelled";
type Campaign = {
  id: string; name: string; channel: "Email" | "Sms"; subject: string; status: CampaignStatus;
  branchId?: string | null; targetLeadStatus?: string | null; scheduledAt?: string | null;
  activatedAt?: string | null; completedAt?: string | null; createdAt?: string;
};
type CampaignForm = {
  name: string; channel: "Email" | "Sms"; subject: string; body: string;
  branchId: string; targetLeadStatus: string; scheduledAt: string;
};
const emptyForm: CampaignForm = { name: "", channel: "Email", subject: "", body: "", branchId: "", targetLeadStatus: "", scheduledAt: "" };
const statuses: CampaignStatus[] = ["Draft", "Scheduled", "Active", "Paused", "Completed", "Cancelled"];
function itemsOf<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object" && Array.isArray((value as { items?: unknown }).items)) return (value as { items: T[] }).items;
  return [];
}
function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { detail?: string; message?: string } } }).response;
    return response?.data?.detail ?? response?.data?.message ?? fallback;
  }
  return fallback;
}
export default function CampaignManagementPage() {
  const [form, setForm] = useState<CampaignForm>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<"All" | CampaignStatus>("All");
  const client = useQueryClient();
  const campaignsQuery = useQuery({
    queryKey: ["crm-campaigns"],
    queryFn: async () => itemsOf<Campaign>((await api.get("/crm/campaigns")).data),
  });
  const campaigns = useMemo(() => (campaignsQuery.data ?? []).filter(x => filter === "All" || x.status === filter), [campaignsQuery.data, filter]);
  const createCampaign = useMutation({
    mutationFn: async () => api.post("/crm/campaigns", {
      name: form.name.trim(), channel: form.channel, subject: form.subject.trim(), body: form.body.trim(),
      branchId: form.branchId.trim() || null, targetLeadStatus: form.targetLeadStatus || null,
      scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
    }),
    onSuccess: async () => { setForm(emptyForm); setShowForm(false); await client.invalidateQueries({ queryKey: ["crm-campaigns"] }); },
  });
  const action = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "activate" | "pause" | "resume" | "complete" | "cancel" }) => {
      if (action === "activate") return api.post(`/crm/campaigns/${encodeURIComponent(id)}/activate`);
      return api.patch(`/crm/campaigns/${encodeURIComponent(id)}/state`, { action });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["crm-campaigns"] }),
  });
  const counts = useMemo(() => {
    const data = campaignsQuery.data ?? [];
    return { total: data.length, active: data.filter(x => x.status === "Active").length, draft: data.filter(x => x.status === "Draft").length };
  }, [campaignsQuery.data]);
  return <section className="module-workspace">
    <div className="module-heading">
      <div><div className="module-kicker"><Megaphone size={13}/> CUSTOMER RELATIONSHIP MANAGEMENT</div><h1>Campaigns<span>.</span></h1><p>Create and operate tenant-scoped email and SMS campaigns with server-enforced lifecycle transitions.</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="module-refresh" onClick={() => campaignsQuery.refetch()} disabled={campaignsQuery.isFetching}><RefreshCw size={14}/> Refresh</button>
        <button className="module-create" type="button" onClick={() => setShowForm(v => !v)}><Plus size={14}/> {showForm ? "Close form" : "New campaign"}</button>
      </div>
    </div>
    <div className="module-form-grid" style={{ marginBottom: 18 }}>
      <div className="module-empty"><div className="module-kicker"><Megaphone size={13}/> CAMPAIGNS</div><h2>{counts.total}</h2><p>Campaigns in your permitted organisation scope.</p></div>
      <div className="module-empty"><div className="module-kicker"><Target size={13}/> ACTIVE</div><h2>{counts.active}</h2><p>Campaigns currently active.</p></div>
      <div className="module-empty"><div className="module-kicker"><CalendarClock size={13}/> DRAFTS</div><h2>{counts.draft}</h2><p>Campaigns awaiting activation.</p></div>
    </div>
    {showForm && <div className="module-empty" style={{ textAlign: "left", marginBottom: 18 }}>
      <h2>Create campaign</h2>
      <form onSubmit={e => { e.preventDefault(); createCampaign.mutate(); }}>
        <div className="module-form-grid">
          <label>Campaign name<input required maxLength={160} value={form.name} onChange={e => setForm(v => ({ ...v, name: e.target.value }))}/></label>
          <label>Channel<select value={form.channel} onChange={e => setForm(v => ({ ...v, channel: e.target.value as "Email" | "Sms" }))}><option value="Email">Email</option><option value="Sms">SMS</option></select></label>
          <label>Subject<input required maxLength={200} value={form.subject} onChange={e => setForm(v => ({ ...v, subject: e.target.value }))}/></label>
          <label>Branch ID (optional)<input value={form.branchId} onChange={e => setForm(v => ({ ...v, branchId: e.target.value }))} placeholder="Required for branch-scoped campaigns"/></label>
          <label>Target lead status<select value={form.targetLeadStatus} onChange={e => setForm(v => ({ ...v, targetLeadStatus: e.target.value }))}><option value="">All eligible leads</option><option value="New">New</option><option value="Contacted">Contacted</option><option value="Qualified">Qualified</option><option value="Converted">Converted</option><option value="Lost">Lost</option></select></label>
          <label>Schedule (optional)<input type="datetime-local" value={form.scheduledAt} onChange={e => setForm(v => ({ ...v, scheduledAt: e.target.value }))}/></label>
          <label style={{ gridColumn: "1 / -1" }}>Message body<textarea required rows={4} maxLength={10000} value={form.body} onChange={e => setForm(v => ({ ...v, body: e.target.value }))}/></label>
        </div>
        {createCampaign.isError && <p className="module-form-error">{errorMessage(createCampaign.error, "Campaign could not be saved.")}</p>}
        <button className="module-create" disabled={createCampaign.isPending || !form.name.trim() || !form.subject.trim() || !form.body.trim()}>{createCampaign.isPending ? "Saving…" : "Create campaign"}</button>
      </form>
    </div>}
    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
      <strong>Campaign directory</strong>
      <select aria-label="Filter campaigns by status" value={filter} onChange={e => setFilter(e.target.value as "All" | CampaignStatus)}>
        <option value="All">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}
      </select>
    </div>
    {campaignsQuery.isLoading ? <div className="module-skeleton"><i/><i/><i/></div> : campaignsQuery.isError ? <div className="module-empty"><h2>Campaign service unavailable</h2><p>{errorMessage(campaignsQuery.error, "Campaigns could not be loaded. Check API access.")}</p><button className="module-refresh" onClick={() => campaignsQuery.refetch()}>Retry</button></div> : campaigns.length === 0 ? <div className="module-empty"><h2>No campaigns found</h2><p>Create a campaign or change the status filter. No sample records are displayed.</p></div> : <div className="schedule-list">{campaigns.map(campaign => <article className="schedule-row" key={campaign.id}>
      <div className="schedule-icon"><Megaphone size={18}/></div>
      <div className="schedule-main"><strong>{campaign.name}</strong><span>{campaign.channel} · {campaign.targetLeadStatus ? `Target: ${campaign.targetLeadStatus}` : "All eligible leads"}</span><small>{campaign.scheduledAt ? `Scheduled ${new Date(campaign.scheduledAt).toLocaleString()}` : "Not scheduled"} · {campaign.subject}</small></div>
      <span className="attendance-status pending">{campaign.status}</span>
      {campaign.status === "Draft" && <button className="module-refresh" disabled={action.isPending} onClick={() => action.mutate({ id: campaign.id, action: "activate" })}>Activate</button>}
      {campaign.status === "Active" && <button className="module-refresh" disabled={action.isPending} onClick={() => action.mutate({ id: campaign.id, action: "pause" })}>Pause</button>}
      {campaign.status === "Paused" && <button className="module-refresh" disabled={action.isPending} onClick={() => action.mutate({ id: campaign.id, action: "resume" })}>Resume</button>}
      {!["Completed", "Cancelled"].includes(campaign.status) && <button className="module-refresh" disabled={action.isPending} onClick={() => { if (window.confirm(`Cancel campaign ${campaign.name}?`)) action.mutate({ id: campaign.id, action: "cancel" }); }}>Cancel</button>}
    </article>)}</div>}
    {action.isError && <p className="module-form-error">{errorMessage(action.error, "Campaign state could not be changed. The server rejected the transition.")}</p>}
  </section>;
}
