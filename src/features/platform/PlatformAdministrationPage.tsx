import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, AlertCircle, BadgeCheck, Building2, CreditCard, Database, FileText, Plus, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import { platformApi } from "../../lib/platformApi";
import { platformSections, type PlatformSectionKey, validatePlatformDraft } from "./platformPolicy";

type Row = Record<string, unknown>;
type Field = { name: string; label: string; type?: string; required?: boolean; placeholder?: string };
type Resource = { title: string; description: string; endpoint: string; columns: string[]; fields?: Field[]; createLabel?: string; empty: string; readOnly?: boolean };

const resources: Record<PlatformSectionKey, Resource> = {
  "Onboarding applications": { title: "Company onboarding applications", description: "Verify owner identity and approve or reject company registration requests.", endpoint: "/platform/onboarding/applications", columns: ["companyName", "industry", "ownerName", "ownerEmail", "billingCycle", "ownerVerified", "status", "createdAt"], empty: "No company onboarding applications are waiting for review.", readOnly: true },
  Companies: { title: "Tenant management", description: "Register tenant workspaces and manage their lifecycle, region and administrative ownership.", endpoint: "/platform/tenants", columns: ["name", "slug", "region", "planName", "employeeCount", "status"], fields: [{name:"name",label:"Company name",required:true},{name:"slug",label:"Tenant slug",required:true},{name:"adminEmail",label:"Primary administrator email",type:"email",required:true},{name:"region",label:"Region",required:true}], createLabel:"Register tenant", empty:"No tenant records are available." },
  "Plans & features": { title: "Plans & features", description: "Define subscription plans, entitlements, employee limits and recurring prices.", endpoint: "/platform/plans", columns: ["name", "code", "currency", "monthlyPrice", "employeeLimit", "status"], fields: [{name:"name",label:"Plan name",required:true},{name:"code",label:"Plan code",required:true},{name:"currency",label:"Currency (ISO 4217)",required:true,placeholder:"INR"},{name:"monthlyPrice",label:"Monthly price",type:"number",required:true},{name:"employeeLimit",label:"Employee limit",type:"number",required:true},{name:"features",label:"Feature keys (comma separated)",required:true}], createLabel:"Create plan", empty:"No subscription plans are available." },
  Subscriptions: { title: "Subscriptions", description: "Assign plans to tenants and review subscription lifecycle and renewal dates.", endpoint: "/platform/subscriptions", columns: ["tenantName", "planName", "billingCycle", "startAt", "renewalAt", "status"], fields: [{name:"tenantId",label:"Tenant ID",required:true},{name:"planId",label:"Plan ID",required:true},{name:"billingCycle",label:"Billing cycle",required:true},{name:"startAt",label:"Start date",type:"date",required:true},{name:"renewalAt",label:"Renewal date",type:"date",required:true}], createLabel:"Assign subscription", empty:"No subscriptions are available." },
  "Usage & infrastructure": { title: "Usage & infrastructure", description: "Review tenant usage, service capacity and configured plan limits.", endpoint: "/platform/usage", columns: ["tenantName", "service", "period", "used", "limit", "unit", "status"], empty: "Usage telemetry is not available.", readOnly: true },
  "Billing & invoices": { title: "Billing & invoices", description: "Review invoice references, billing periods, amounts and payment status.", endpoint: "/platform/invoices", columns: ["invoiceNumber", "tenantName", "issuedAt", "dueAt", "currency", "total", "status"], empty: "No billing invoices are available.", readOnly: true },
  "Security centre": { title: "Security centre", description: "Review platform security events and privileged access alerts.", endpoint: "/platform/security/events", columns: ["eventType", "severity", "actor", "tenantName", "createdAt", "status"], empty: "No security events are available.", readOnly: true },
  "Global audit log": { title: "Global audit log", description: "Review platform-wide administrative actions and tenant-scoped audit events.", endpoint: "/platform/audit", columns: ["action", "actor", "tenantName", "resourceType", "resourceId", "createdAt"], empty: "No audit events are available.", readOnly: true },
  "Support desk": { title: "Platform support desk", description: "Review tenant escalations, priority and service-level resolution status.", endpoint: "/platform/support/tickets", columns: ["ticketNumber", "tenantName", "subject", "priority", "status", "createdAt"], empty: "No platform support tickets are available.", readOnly: true },
  "Platform announcements": { title: "Platform announcements", description: "Publish operational notices to all tenants or selected audiences.", endpoint: "/platform/announcements", columns: ["title", "audience", "publishedAt", "status", "createdBy"], fields: [{name:"title",label:"Announcement title",required:true},{name:"body",label:"Message",type:"textarea",required:true},{name:"audience",label:"Audience",required:true,placeholder:"all-tenants"},{name:"publishAt",label:"Publish date",type:"datetime-local"}], createLabel:"Create announcement", empty:"No platform announcements are available." },
  "Security & compliance": { title: "Security & compliance", description: "Review control coverage, evidence status and scheduled compliance reviews.", endpoint: "/platform/compliance/controls", columns: ["controlCode", "title", "framework", "owner", "lastReviewedAt", "status"], empty: "No compliance control records are available.", readOnly: true },
};

function rowsOf(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[];
  if (data && typeof data === "object") {
    const value = data as { items?: unknown; data?: unknown; results?: unknown };
    for (const candidate of [value.items, value.data, value.results]) if (Array.isArray(candidate)) return candidate as Row[];
  }
  return [];
}
function cell(row: Row, key: string): string {
  const value = row[key];
  if (key === "ownerVerified") return value === true ? "Verified" : "Awaiting verification";
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return "Details";
  return String(value);
}
function recordId(row: Row): string | null {
  const id = row.id ?? row.tenantId ?? row.subscriptionId ?? row.invoiceId;
  return id === undefined || id === null ? null : String(id);
}

export default function PlatformAdministrationPage({ activeSection }: { activeSection: string }) {
  const section = (platformSections as readonly string[]).includes(activeSection) ? activeSection as PlatformSectionKey : "Companies";
  const resource = resources[section];
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewMode, setReviewMode] = useState<"approve" | "reject">("approve");
  const [selectedApplicationId, setSelectedApplicationId] = useState("");
  const [reviewValues, setReviewValues] = useState({ tenantCode: "", branchName: "Main Branch", branchCode: "MAIN", timeZoneId: "Asia/Kolkata", employeeCode: "OWNER-001", reason: "" });
  const queryKey = ["platform-admin", resource.endpoint];
  const query = useQuery({ queryKey, queryFn: async () => rowsOf((await platformApi.get(resource.endpoint)).data), retry: false });
  const filtered = useMemo(() => (query.data ?? []).filter((row) => JSON.stringify(row).toLowerCase().includes(search.toLowerCase())), [query.data, search]);
  const create = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => platformApi.post(resource.endpoint, payload),
    onSuccess: async () => { setFormOpen(false); setValues({}); setFeedback("The server accepted the request."); setErrorMessage(""); await client.invalidateQueries({ queryKey }); },
    onError: () => { setErrorMessage("The request was rejected or the platform service is unavailable. No local changes were applied."); },
  });
  const tenantStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => platformApi.patch(`/platform/tenants/${encodeURIComponent(id)}/status`, { status }),
    onSuccess: async () => { setFeedback("Tenant status updated by the server."); setErrorMessage(""); await client.invalidateQueries({ queryKey }); },
    onError: () => setErrorMessage("Tenant status could not be changed. Verify platform permissions and the tenant service."),
  });
  const subscriptionStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => platformApi.patch(`/platform/subscriptions/${encodeURIComponent(id)}/status`, { status }),
    onSuccess: async () => { setFeedback("Subscription status updated by the server."); setErrorMessage(""); await client.invalidateQueries({ queryKey }); },
    onError: () => setErrorMessage("Subscription status could not be changed. Verify platform permissions and the billing service."),
  });

  const approveApplication = useMutation({
    mutationFn: async () => platformApi.post(`/platform/onboarding/applications/${encodeURIComponent(selectedApplicationId)}/approve`, {
      tenantCode: reviewValues.tenantCode.trim(),
      branchName: reviewValues.branchName.trim(),
      branchCode: reviewValues.branchCode.trim(),
      timeZoneId: reviewValues.timeZoneId.trim(),
      employeeCode: reviewValues.employeeCode.trim(),
    }),
    onSuccess: async () => { setReviewOpen(false); setFeedback("Application approved and tenant provisioning completed."); setErrorMessage(""); await client.invalidateQueries({ queryKey }); },
    onError: () => setErrorMessage("Approval failed. Verify the owner's Microsoft identity, tenant code uniqueness and platform service health."),
  });
  const rejectApplication = useMutation({
    mutationFn: async () => platformApi.post(`/platform/onboarding/applications/${encodeURIComponent(selectedApplicationId)}/reject`, { reason: reviewValues.reason.trim() }),
    onSuccess: async () => { setReviewOpen(false); setFeedback("Application rejected and the decision was recorded."); setErrorMessage(""); await client.invalidateQueries({ queryKey }); },
    onError: () => setErrorMessage("The application could not be rejected. It may already have been reviewed."),
  });
  const openReview = (row: Row, mode: "approve" | "reject") => {
    const id = recordId(row);
    if (!id) return;
    const suggestedCode = String(row.companyName ?? "").toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28);
    setSelectedApplicationId(id);
    setReviewMode(mode);
    setReviewValues({ tenantCode: suggestedCode, branchName: "Main Branch", branchCode: "MAIN", timeZoneId: "Asia/Kolkata", employeeCode: "OWNER-001", reason: "" });
    setErrorMessage("");
    setReviewOpen(true);
  };
  const submitReview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reviewMode === "approve") {
      if (!reviewValues.tenantCode.trim() || !reviewValues.branchName.trim() || !reviewValues.branchCode.trim() || !reviewValues.timeZoneId.trim() || !reviewValues.employeeCode.trim()) {
        setErrorMessage("Complete all tenant and branch provisioning fields.");
        return;
      }
      approveApplication.mutate();
    } else {
      if (!reviewValues.reason.trim()) { setErrorMessage("A rejection reason is required."); return; }
      rejectApplication.mutate();
    }
  };

  const openCreate = () => { setValues({}); setFeedback(""); setErrorMessage(""); create.reset(); setFormOpen(true); };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const issue = validatePlatformDraft(section, values);
    if (issue) { setErrorMessage(issue); return; }
    const payload: Record<string, unknown> = { ...values };
    if (section === "Plans & features") {
      payload.monthlyPrice = Number(values.monthlyPrice);
      payload.employeeLimit = Number(values.employeeLimit);
      payload.features = values.features.split(",").map((feature) => feature.trim()).filter(Boolean);
    }
    create.mutate(payload);
  };
  const icon = section === "Companies" ? Building2 : section.includes("Subscription") || section.includes("Billing") || section.includes("Plans") ? CreditCard : section.includes("Security") || section.includes("Compliance") ? ShieldCheck : section.includes("Usage") ? Activity : section.includes("Audit") ? FileText : Database;
  const Icon = icon;
  const pending = create.isPending || tenantStatus.isPending || subscriptionStatus.isPending || approveApplication.isPending || rejectApplication.isPending;

  return <section className="platform-admin-page">
    <header className="platform-admin-heading">
      <div><div className="platform-kicker"><Globe2Icon/> PLATFORM CONTROL PLANE</div><h1>{resource.title}<em>.</em></h1><p>{resource.description}</p></div>
      <div className="platform-admin-actions">{resource.fields && <button className="platform-admin-primary" onClick={openCreate}><Plus size={15}/>{resource.createLabel}</button>}<button className="platform-admin-secondary" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw size={14}/> Refresh</button></div>
    </header>
    <div className="platform-admin-summary"><div><Icon size={18}/><strong>{query.isLoading ? "…" : query.data?.length ?? "—"}</strong><span>Records returned</span></div><div><BadgeCheck size={18}/><strong>{query.isError ? "Unavailable" : "Connected"}</strong><span>API status</span></div><div><ShieldCheck size={18}/><strong>Server enforced</strong><span>Authorization boundary</span></div></div>
    <div className="platform-admin-toolbar"><label><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${resource.title.toLowerCase()}`}/></label><span><Database size={13}/> {resource.endpoint}</span></div>
    {feedback && <div className="platform-admin-feedback">{feedback}</div>}
    {errorMessage && <div className="platform-admin-error"><AlertCircle size={15}/>{errorMessage}<button onClick={() => setErrorMessage("")} aria-label="Dismiss error"><X size={14}/></button></div>}
    {query.isLoading ? <div className="platform-admin-empty">Loading records…</div> : query.isError ? <div className="platform-admin-empty platform-admin-failed"><AlertCircle size={22}/><strong>{resource.title} unavailable</strong><span>The platform API did not return records. This workspace does not display fabricated tenant or billing data.</span><button className="platform-admin-secondary" onClick={() => query.refetch()}>Retry request</button></div> : filtered.length === 0 ? <div className="platform-admin-empty"><Icon size={23}/><strong>{search ? "No matching records" : resource.empty}</strong><span>{search ? "Try a different search term." : "Records will appear when the platform service returns them."}</span>{resource.fields && <button className="platform-admin-primary" onClick={openCreate}><Plus size={14}/> {resource.createLabel}</button>}</div> : <div className="platform-admin-table-wrap"><table><thead><tr>{resource.columns.map((column) => <th key={column}>{column.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}</th>)}{(section === "Companies" || section === "Subscriptions" || section === "Onboarding applications") && <th>Actions</th>}</tr></thead><tbody>{filtered.map((row, index) => {
      const id = recordId(row);
      const status = cell(row, "status").toLowerCase();
      return <tr key={id ?? index}>{resource.columns.map((column) => <td key={column}>{cell(row, column)}</td>)}{section === "Companies" && <td>{id && <button className="platform-admin-row-action" disabled={pending} onClick={() => tenantStatus.mutate({ id, status: status === "active" ? "suspended" : "active" })}>{status === "active" ? "Suspend" : "Activate"}</button>}</td>}{section === "Onboarding applications" && <td>{id && status === "pending" && <><button className="platform-admin-row-action" disabled={pending || row.ownerVerified !== true} title={row.ownerVerified === true ? "Approve and provision tenant" : "Owner must verify their Microsoft identity first"} onClick={() => openReview(row, "approve")}>Approve</button><button className="platform-admin-row-action" disabled={pending} onClick={() => openReview(row, "reject")}>Reject</button></>}</td>}{section === "Subscriptions" && <td>{id && <button className="platform-admin-row-action" disabled={pending} onClick={() => subscriptionStatus.mutate({ id, status: status === "active" ? "paused" : "active" })}>{status === "active" ? "Pause" : "Activate"}</button>}</td>}</tr>;
    })}</tbody></table></div>}
    <footer className="platform-admin-footnote"><ShieldCheck size={13}/> Tenant lifecycle, subscriptions, billing and compliance actions are performed by authorized platform APIs. The browser is not an authorization boundary.</footer>
    {formOpen && <div className="platform-admin-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}><section className="platform-admin-modal" role="dialog" aria-modal="true" aria-labelledby="platform-admin-form-title"><header><div><span>PLATFORM ADMINISTRATION</span><h2 id="platform-admin-form-title">{resource.createLabel}</h2></div><button onClick={() => setFormOpen(false)} aria-label="Close"><X size={17}/></button></header><form onSubmit={submit}><div className="platform-admin-form-grid">{resource.fields?.map((field) => <label key={field.name}>{field.label}{field.type === "textarea" ? <textarea required={field.required} value={values[field.name] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}/> : <input type={field.type ?? "text"} required={field.required} placeholder={field.placeholder} value={values[field.name] ?? ""} onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}/>}</label>)}</div><div className="platform-admin-modal-actions"><button type="button" className="platform-admin-secondary" onClick={() => setFormOpen(false)}>Cancel</button><button type="submit" className="platform-admin-primary" disabled={create.isPending}>{create.isPending ? "Submitting…" : "Submit to platform"}</button></div></form></section></div>}

    {reviewOpen && <div className="platform-admin-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReviewOpen(false); }}><section className="platform-admin-modal" role="dialog" aria-modal="true" aria-labelledby="onboarding-review-title"><header><div><span>COMPANY ONBOARDING</span><h2 id="onboarding-review-title">{reviewMode === "approve" ? "Approve and provision tenant" : "Reject application"}</h2></div><button onClick={() => setReviewOpen(false)} aria-label="Close"><X size={17}/></button></header><form onSubmit={submitReview}>{reviewMode === "approve" ? <div className="platform-admin-form-grid"><label>Tenant code<input required maxLength={32} value={reviewValues.tenantCode} onChange={(event) => setReviewValues((current) => ({ ...current, tenantCode: event.target.value.toUpperCase() }))}/></label><label>Initial branch name<input required value={reviewValues.branchName} onChange={(event) => setReviewValues((current) => ({ ...current, branchName: event.target.value }))}/></label><label>Branch code<input required maxLength={32} value={reviewValues.branchCode} onChange={(event) => setReviewValues((current) => ({ ...current, branchCode: event.target.value.toUpperCase() }))}/></label><label>Time zone<input required value={reviewValues.timeZoneId} onChange={(event) => setReviewValues((current) => ({ ...current, timeZoneId: event.target.value }))}/></label><label>Owner employee code<input required maxLength={32} value={reviewValues.employeeCode} onChange={(event) => setReviewValues((current) => ({ ...current, employeeCode: event.target.value.toUpperCase() }))}/></label></div> : <div className="platform-admin-form-grid"><label>Reason for rejection<textarea required maxLength={1000} value={reviewValues.reason} onChange={(event) => setReviewValues((current) => ({ ...current, reason: event.target.value }))}/></label></div>}<div className="platform-admin-modal-actions"><button type="button" className="platform-admin-secondary" onClick={() => setReviewOpen(false)}>Cancel</button><button type="submit" className="platform-admin-primary" disabled={approveApplication.isPending || rejectApplication.isPending}>{approveApplication.isPending || rejectApplication.isPending ? "Processing…" : reviewMode === "approve" ? "Approve and create tenant" : "Confirm rejection"}</button></div></form></section></div>}
  </section>;
}

function Globe2Icon() { return <span aria-hidden="true">◉</span>; }
