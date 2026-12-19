import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Megaphone, Plus, RefreshCw, Target } from "lucide-react";
import { api } from "../../lib/api";

type CampaignStatus = "Draft" | "Scheduled" | "Active" | "Paused" | "Completed" | "Cancelled";
type Campaign = {
  id: string;
  name: string;
  objective: string;
  description?: string | null;
  status: CampaignStatus;
  startsAt?: string | null;
  endsAt?: string | null;
  territoryId?: string | null;
  ownerEmployeeId?: string | null;
  budgetAmount?: number | null;
  currency?: string | null;
};
type AutomationRule = {
  id: string;
  name: string;
  trigger: string;
  action: string;
  enabled: boolean;
};
type CampaignForm = {
  name: string;
  objective: string;
  description: string;
  startsAt: string;
  endsAt: string;
  territoryId: string;
  ownerEmployeeId: string;
  budgetAmount: string;
  currency: string;
};

const emptyForm: CampaignForm = {
  name: "", objective: "Customer acquisition", description: "", startsAt: "", endsAt: "",
  territoryId: "", ownerEmployeeId: "", budgetAmount: "", currency: "INR",
};
const statuses: CampaignStatus[] = ["Draft", "Scheduled", "Active", "Paused", "Completed", "Cancelled"];

function unwrapItems<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object" && Array.isArray((value as { items?: unknown }).items)) {
    return (value as { items: T[] }).items;
  }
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
  const [selected, setSelected] = useState<Campaign | null>(null);
  const [ruleForm, setRuleForm] = useState({ name: "", trigger: "LeadCreated", action: "CreateFollowUp" });
  const [filter, setFilter] = useState<"All" | CampaignStatus>("All");
  const queryClient = useQueryClient();

  const campaignsQuery = useQuery({
    queryKey: ["crm-campaigns", filter],
    queryFn: async () => {
      const response = await api.get("/campaigns", { params: filter === "All" ? undefined : { status: filter } });
      return unwrapItems<Campaign>(response.data);
    },
  });

  const rulesQuery = useQuery({
    queryKey: ["crm-campaign-rules", selected?.id],
    enabled: Boolean(selected?.id),
    queryFn: async () => {
      const response = await api.get(`/campaigns/${selected!.id}/automation-rules`);
      return unwrapItems<AutomationRule>(response.data);
    },
  });

  const createCampaign = useMutation({
    mutationFn: async () => api.post("/campaigns", {
      name: form.name.trim(), objective: form.objective, description: form.description.trim() || null,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      territoryId: form.territoryId.trim() || null,
      ownerEmployeeId: form.ownerEmployeeId.trim() || null,
      budgetAmount: form.budgetAmount ? Number(form.budgetAmount) : null,
      currency: form.currency,
    }),
    onSuccess: async () => {
      setForm(emptyForm); setShowForm(false);
      await queryClient.invalidateQueries({ queryKey: ["crm-campaigns"] });
    },
  });

  const changeStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: CampaignStatus }) =>
      api.post(`/campaigns/${id}/status`, { status }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["crm-campaigns"] }),
  });

  const createRule = useMutation({
    mutationFn: async () => api.post(`/campaigns/${selected!.id}/automation-rules`, {
      name: ruleForm.name.trim(), trigger: ruleForm.trigger, action: ruleForm.action,
    }),
    onSuccess: async () => {
      setRuleForm({ name: "", trigger: "LeadCreated", action: "CreateFollowUp" });
      await queryClient.invalidateQueries({ queryKey: ["crm-campaign-rules", selected?.id] });
    },
  });

  const toggleRule = useMutation({
    mutationFn: async ({ rule, enabled }: { rule: AutomationRule; enabled: boolean }) =>
      api.patch(`/campaigns/${selected!.id}/automation-rules/${rule.id}`, { enabled }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["crm-campaign-rules", selected?.id] }),
  });

  const counts = useMemo(() => {
    const data = campaignsQuery.data ?? [];
    return { total: data.length, active: data.filter(item => item.status === "Active").length, draft: data.filter(item => item.status === "Draft").length };
  }, [campaignsQuery.data]);

  return <section className="module-workspace">
    <div className="module-heading">
      <div><div className="module-kicker"><Megaphone size={13}/> CUSTOMER RELATIONSHIP MANAGEMENT</div><h1>Campaigns & automation<span>.</span></h1><p>Plan campaigns, manage lifecycle status and configure event-driven follow-up rules.</p></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="module-refresh" onClick={() => campaignsQuery.refetch()} disabled={campaignsQuery.isFetching}><RefreshCw size={14}/> Refresh</button>
        <button className="module-create" type="button" onClick={() => setShowForm(value => !value)}><Plus size={14}/> {showForm ? "Close form" : "New campaign"}</button>
      </div>
    </div>

    <div className="module-form-grid" style={{ marginBottom: 18 }}>
      <div className="module-empty"><div className="module-kicker"><Megaphone size={13}/> CAMPAIGNS</div><h2>{counts.total}</h2><p>Campaigns returned by the API for the selected filter.</p></div>
      <div className="module-empty"><div className="module-kicker"><Target size={13}/> ACTIVE</div><h2>{counts.active}</h2><p>Campaigns currently marked active.</p></div>
      <div className="module-empty"><div className="module-kicker"><CalendarClock size={13}/> DRAFTS</div><h2>{counts.draft}</h2><p>Campaigns awaiting launch or review.</p></div>
    </div>

    {showForm && <div className="module-empty" style={{ textAlign: "left", marginBottom: 18 }}>
      <h2>Create campaign</h2>
      <form onSubmit={event => { event.preventDefault(); createCampaign.mutate(); }}>
        <div className="module-form-grid">
          <label>Campaign name<input required maxLength={160} value={form.name} onChange={event => setForm(value => ({ ...value, name: event.target.value }))}/></label>
          <label>Objective<select value={form.objective} onChange={event => setForm(value => ({ ...value, objective: event.target.value }))}><option>Customer acquisition</option><option>Customer retention</option><option>Product promotion</option><option>Lead generation</option><option>Customer reactivation</option><option>Brand awareness</option></select></label>
          <label>Start date<input type="datetime-local" value={form.startsAt} onChange={event => setForm(value => ({ ...value, startsAt: event.target.value }))}/></label>
          <label>End date<input type="datetime-local" min={form.startsAt || undefined} value={form.endsAt} onChange={event => setForm(value => ({ ...value, endsAt: event.target.value }))}/></label>
          <label>Territory ID<input maxLength={100} value={form.territoryId} onChange={event => setForm(value => ({ ...value, territoryId: event.target.value }))}/></label>
          <label>Owner employee ID<input maxLength={100} value={form.ownerEmployeeId} onChange={event => setForm(value => ({ ...value, ownerEmployeeId: event.target.value }))}/></label>
          <label>Budget<input type="number" min="0" step="0.01" value={form.budgetAmount} onChange={event => setForm(value => ({ ...value, budgetAmount: event.target.value }))}/></label>
          <label>Currency<select value={form.currency} onChange={event => setForm(value => ({ ...value, currency: event.target.value }))}><option>INR</option><option>USD</option><option>AED</option><option>EUR</option></select></label>
          <label style={{ gridColumn: "1 / -1" }}>Description<textarea rows={3} maxLength={3000} value={form.description} onChange={event => setForm(value => ({ ...value, description: event.target.value }))}/></label>
        </div>
        {createCampaign.isError && <p className="module-form-error">{errorMessage(createCampaign.error, "Campaign could not be saved. The campaign API may not yet be available.")}</p>}
        <button className="module-create" disabled={createCampaign.isPending}>{createCampaign.isPending ? "Saving…" : "Create campaign"}</button>
      </form>
    </div>}

    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
      <strong>Campaign directory</strong>
      <select aria-label="Filter campaigns by status" value={filter} onChange={event => setFilter(event.target.value as "All" | CampaignStatus)}>
        <option value="All">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}
      </select>
    </div>
    {campaignsQuery.isLoading ? <div className="module-skeleton"><i/><i/><i/></div> : campaignsQuery.isError ? <div className="module-empty"><h2>Campaign service unavailable</h2><p>{errorMessage(campaignsQuery.error, "Campaigns could not be loaded. Check the API connection and permissions.")}</p><button className="module-refresh" onClick={() => campaignsQuery.refetch()}>Retry</button></div> : (campaignsQuery.data ?? []).length === 0 ? <div className="module-empty"><h2>No campaigns found</h2><p>Create a campaign or change the status filter. No sample records are displayed.</p></div> : <div className="schedule-list">{campaignsQuery.data!.map(campaign => <article className="schedule-row" key={campaign.id}>
      <div className="schedule-icon"><Megaphone size={18}/></div>
      <div className="schedule-main"><strong>{campaign.name}</strong><span>{campaign.objective} · {campaign.territoryId ? `Territory ${campaign.territoryId}` : "No territory assigned"}</span><small>{campaign.startsAt ? new Date(campaign.startsAt).toLocaleString() : "Start not scheduled"} – {campaign.endsAt ? new Date(campaign.endsAt).toLocaleString() : "No end date"}</small></div>
      <select aria-label={`Status for ${campaign.name}`} value={campaign.status} disabled={changeStatus.isPending} onChange={event => changeStatus.mutate({ id: campaign.id, status: event.target.value as CampaignStatus })}>{statuses.map(status => <option key={status}>{status}</option>)}</select>
      <button className="module-refresh" onClick={() => setSelected(campaign)}>Automation</button>
    </article>)}</div>}

    {selected && <div className="module-empty" style={{ textAlign: "left", marginTop: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}><h2>Automation rules · {selected.name}</h2><button className="module-refresh" onClick={() => setSelected(null)}>Close</button></div>
      <p>Rules are evaluated by the server when their configured event occurs. Creating a rule here does not execute automation in the browser.</p>
      <form onSubmit={event => { event.preventDefault(); createRule.mutate(); }}>
        <div className="module-form-grid">
          <label>Rule name<input required maxLength={120} value={ruleForm.name} onChange={event => setRuleForm(value => ({ ...value, name: event.target.value }))}/></label>
          <label>Trigger<select value={ruleForm.trigger} onChange={event => setRuleForm(value => ({ ...value, trigger: event.target.value }))}><option value="LeadCreated">Lead created</option><option value="LeadStatusChanged">Lead status changed</option><option value="VisitVerified">Visit verified</option><option value="FollowUpOverdue">Follow-up overdue</option><option value="CampaignStarted">Campaign started</option></select></label>
          <label>Action<select value={ruleForm.action} onChange={event => setRuleForm(value => ({ ...value, action: event.target.value }))}><option value="CreateFollowUp">Create follow-up</option><option value="AssignLead">Assign lead</option><option value="NotifyOwner">Notify owner</option><option value="CreateTask">Create task</option></select></label>
        </div>
        {createRule.isError && <p className="module-form-error">{errorMessage(createRule.error, "Automation rule could not be saved. Check campaign automation API availability.")}</p>}
        <button className="module-create" disabled={createRule.isPending || !ruleForm.name.trim()}>Add automation rule</button>
      </form>
      {rulesQuery.isLoading ? <div className="module-skeleton"><i/></div> : rulesQuery.isError ? <p>Automation rules are unavailable from the server.</p> : (rulesQuery.data ?? []).length === 0 ? <p>No automation rules configured for this campaign.</p> : <div className="schedule-list">{rulesQuery.data!.map(rule => <article className="schedule-row" key={rule.id}><div className="schedule-main"><strong>{rule.name}</strong><span>{rule.trigger} → {rule.action}</span></div><label><input type="checkbox" checked={rule.enabled} disabled={toggleRule.isPending} onChange={event => toggleRule.mutate({ rule, enabled: event.target.checked })}/> Enabled</label></article>)}</div>}
    </div>}
  </section>;
}
