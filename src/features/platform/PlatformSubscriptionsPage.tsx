import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CreditCard, RefreshCw, ShieldAlert } from "lucide-react";
import { platformApi } from "../../lib/platformApi";

type Plan = { id: string; code: string; name: string; currency: string; monthlyPrice: number; annualPrice: number; maxEmployees: number; maxBranches: number; trialDays: number; isActive: boolean };
type Subscription = { id: string; status: string; billingCycle: string; currentPeriodEndsAt?: string | null; trialEndsAt?: string | null; planCode: string; planName: string };
type Tenant = { id: string; name: string; code: string; isActive: boolean; subscription?: Subscription | null };
type Page<T> = { items: T[]; total?: number; page?: number; pageSize?: number };

const dateLabel = (value?: string | null) => value ? (Number.isNaN(Date.parse(value)) ? value : new Date(value).toLocaleDateString()) : "—";
const statusTone = (status?: string) => ["active", "trialing"].includes((status ?? "").toLowerCase()) ? "approved" : ["pastdue", "past_due"].includes((status ?? "").toLowerCase()) ? "pending" : "neutral";

export default function PlatformSubscriptionsPage() {
  const client = useQueryClient();
  const [tenantId, setTenantId] = useState("");
  const [planId, setPlanId] = useState("");
  const [billingCycle, setBillingCycle] = useState("Monthly");
  const [startTrial, setStartTrial] = useState(true);
  const [action, setAction] = useState("activate");
  const [graceDays, setGraceDays] = useState("7");
  const [cancelAtPeriodEnd, setCancelAtPeriodEnd] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const tenants = useQuery({
    queryKey: ["platform-subscription-tenants"],
    queryFn: async () => (await platformApi.get<Page<Tenant>>("/platform/tenants", { params: { page: 1, pageSize: 100 } })).data,
    retry: false,
  });
  const plans = useQuery({
    queryKey: ["platform-subscription-plans"],
    queryFn: async () => (await platformApi.get<Page<Plan>>("/platform/subscription-plans")).data,
    retry: false,
  });
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["platform-subscription-tenants"] }),
      client.invalidateQueries({ queryKey: ["platform-subscription-plans"] }),
      client.invalidateQueries({ queryKey: ["platform-usage"] }),
    ]);
  };
  const create = useMutation({
    mutationFn: () => platformApi.post(`/platform/tenants/${encodeURIComponent(tenantId)}/subscription`, { planId, billingCycle, startTrial }),
    onSuccess: async () => { setMessage("Subscription created."); setError(""); setTenantId(""); await refresh(); },
    onError: () => setError("Subscription creation failed. Check the tenant, active plan and platform administrator access."),
  });
  const update = useMutation({
    mutationFn: () => platformApi.patch(`/platform/tenants/${encodeURIComponent(tenantId)}/subscription`, {
      action,
      ...(action === "change_plan" ? { planId } : {}),
      ...(action === "change_plan" || action === "activate" ? { billingCycle } : {}),
      ...(action === "past_due" ? { graceDays: Number(graceDays) } : {}),
      ...(action === "cancel" ? { cancelAtPeriodEnd } : {}),
    }),
    onSuccess: async () => { setMessage("Subscription lifecycle action completed."); setError(""); await refresh(); },
    onError: () => setError("The lifecycle action was rejected. The subscription may not exist or the requested transition may be invalid."),
  });

  const items = tenants.data?.items ?? [];
  const availablePlans = (plans.data?.items ?? []).filter((plan) => plan.isActive);
  const selectedTenant = items.find((tenant) => tenant.id === tenantId);
  const hasSubscription = Boolean(selectedTenant?.subscription);
  const pending = create.isPending || update.isPending;

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage(""); setError("");
    if (!tenantId) { setError("Select a tenant first."); return; }
    if (action === "create") {
      if (!planId) { setError("Select an active subscription plan."); return; }
      create.mutate();
      return;
    }
    if (!hasSubscription) { setError("The selected tenant does not have a subscription to update."); return; }
    if (action === "change_plan" && !planId) { setError("Select the new plan."); return; }
    if (action === "past_due" && (!Number.isInteger(Number(graceDays)) || Number(graceDays) < 1 || Number(graceDays) > 30)) { setError("Grace days must be between 1 and 30."); return; }
    update.mutate();
  };

  return <section className="platform-admin-page">
    <header className="platform-admin-heading">
      <div><div className="platform-kicker"><CreditCard size={14}/> PLATFORM BILLING CONTROL</div><h1>Subscriptions<em>.</em></h1><p>Assign plans and manage tenant subscription lifecycle through the platform API. Payment collection and invoices are not part of this workspace.</p></div>
      <button className="platform-admin-secondary" onClick={() => { tenants.refetch(); plans.refetch(); }} disabled={tenants.isFetching || plans.isFetching}><RefreshCw size={14}/> Refresh</button>
    </header>
    <div className="platform-admin-summary"><div><CreditCard size={18}/><strong>{items.filter((tenant) => tenant.subscription).length}</strong><span>Assigned subscriptions</span></div><div><BadgeCheck size={18}/><strong>{items.filter((tenant) => tenant.subscription?.status.toLowerCase() === "active").length}</strong><span>Active subscriptions</span></div><div><ShieldAlert size={18}/><strong>{items.filter((tenant) => !tenant.subscription).length}</strong><span>Awaiting assignment</span></div></div>
    {(tenants.isError || plans.isError) ? <div className="platform-admin-empty platform-admin-failed"><ShieldAlert size={22}/><strong>Subscription data unavailable</strong><span>Verify platform-admin access and backend deployment. No sample subscription data is shown.</span><button className="platform-admin-secondary" onClick={() => { tenants.refetch(); plans.refetch(); }}>Retry</button></div> : tenants.isLoading || plans.isLoading ? <div className="platform-admin-empty">Loading subscription records…</div> : <>
      <form className="platform-admin-modal" style={{ position: "static", width: "100%", maxWidth: "none", marginBottom: 20 }} onSubmit={submit}>
        <header><div><span>SUBSCRIPTION LIFECYCLE</span><h2>{selectedTenant?.subscription ? "Manage tenant subscription" : "Assign a subscription"}</h2></div></header>
        <div className="platform-admin-form-grid">
          <label>Tenant<select required value={tenantId} onChange={(event) => { const nextId = event.target.value; const nextTenant = items.find((tenant) => tenant.id === nextId); setTenantId(nextId); setPlanId(""); setAction(nextTenant?.subscription ? "activate" : "create"); setError(""); }}><option value="">Select tenant</option>{items.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name} ({tenant.code})</option>)}</select></label>
          {selectedTenant?.subscription ? <label>Lifecycle action<select value={action} onChange={(event) => setAction(event.target.value)}><option value="activate">Activate / renew</option><option value="past_due">Mark past due</option><option value="suspend">Suspend</option><option value="cancel">Cancel</option><option value="expire">Expire</option><option value="change_plan">Change plan</option></select></label> : <label>Action<select value="create" disabled><option value="create">Create subscription</option></select></label>}
          {(action === "create" || action === "change_plan") && <label>Active plan<select required value={planId} onChange={(event) => setPlanId(event.target.value)}><option value="">Select plan</option>{availablePlans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {plan.code} · {plan.currency} {plan.monthlyPrice}/month</option>)}</select></label>}
          {(action === "create" || action === "activate" || action === "change_plan") && <label>Billing cycle<select value={billingCycle} onChange={(event) => setBillingCycle(event.target.value)}><option value="Monthly">Monthly</option><option value="Annual">Annual</option></select></label>}
          {action === "create" && <label className="platform-admin-check"><input type="checkbox" checked={startTrial} onChange={(event) => setStartTrial(event.target.checked)}/> Start the plan's configured trial period</label>}
          {action === "past_due" && <label>Grace period (days)<input type="number" min="1" max="30" value={graceDays} onChange={(event) => setGraceDays(event.target.value)}/></label>}
          {action === "cancel" && <label className="platform-admin-check"><input type="checkbox" checked={cancelAtPeriodEnd} onChange={(event) => setCancelAtPeriodEnd(event.target.checked)}/> Cancel at the end of the current period</label>}
        </div>
        {selectedTenant?.subscription && <p className="hr-policy-note">Current: {selectedTenant.subscription.planName} · {selectedTenant.subscription.status} · {selectedTenant.subscription.billingCycle} · Period ends {dateLabel(selectedTenant.subscription.currentPeriodEndsAt)}</p>}
        {error && <div className="platform-admin-error"><ShieldAlert size={15}/>{error}</div>}
        {message && <div className="platform-admin-feedback">{message}</div>}
        <div className="platform-admin-modal-actions"><button type="submit" className="platform-admin-primary" disabled={pending || !tenantId || (selectedTenant?.subscription && action === "create") || (!selectedTenant?.subscription && action !== "create")}>{pending ? "Processing…" : selectedTenant?.subscription ? "Apply lifecycle action" : "Create subscription"}</button></div>
      </form>
      <div className="platform-admin-table-wrap"><table><thead><tr><th>Tenant</th><th>Plan</th><th>Status</th><th>Cycle</th><th>Period ends</th><th>Trial ends</th></tr></thead><tbody>{items.map((tenant) => <tr key={tenant.id}><td><strong>{tenant.name}</strong><br/><small>{tenant.code}</small></td><td>{tenant.subscription?.planName ?? "Not assigned"}</td><td>{tenant.subscription ? <span className={`attendance-status ${statusTone(tenant.subscription.status)}`}>{tenant.subscription.status}</span> : "—"}</td><td>{tenant.subscription?.billingCycle ?? "—"}</td><td>{dateLabel(tenant.subscription?.currentPeriodEndsAt)}</td><td>{dateLabel(tenant.subscription?.trialEndsAt)}</td></tr>)}</tbody></table></div>
    </>}
    <p className="hr-policy-note">All operations are authorized and audited by the backend platform-admin API. Changing subscription status does not process a payment or issue an invoice.</p>
  </section>;
}
