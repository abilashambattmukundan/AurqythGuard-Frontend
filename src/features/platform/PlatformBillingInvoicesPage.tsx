import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, RefreshCw, ShieldAlert, X } from "lucide-react";
import { platformApi } from "../../lib/platformApi";

type Tenant = { id: string; name: string; code: string; isActive: boolean; subscription?: { status: string; planName: string; billingCycle: string } | null };
type Invoice = { id: string; tenantId: string; tenantName: string; tenantCode: string; invoiceNumber: string; currency: string; description: string; subtotal: number; taxAmount: number; total: number; paidAmount: number; outstandingAmount: number; issuedAt: string; dueAt: string; paidAt?: string | null; status: string };
type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
const money = (value: number, currency: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(value);
const date = (value: string) => new Date(value).toLocaleDateString();

export default function PlatformBillingInvoicesPage() {
  const cache = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [tenantId, setTenantId] = useState("");
  const [dueDays, setDueDays] = useState("14");
  const [taxAmount, setTaxAmount] = useState("0");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const invoices = useQuery({
    queryKey: ["platform-billing-invoices", status],
    queryFn: async () => (await platformApi.get<Page<Invoice>>("/platform/billing/invoices", { params: { page: 1, pageSize: 100, status: status || undefined } })).data,
    retry: false,
  });
  const tenants = useQuery({
    queryKey: ["platform-billing-tenants"],
    queryFn: async () => (await platformApi.get<Page<Tenant>>("/platform/tenants", { params: { page: 1, pageSize: 100 } })).data,
    retry: false,
  });
  const create = useMutation({
    mutationFn: async () => (await platformApi.post("/platform/billing/invoices", {
      tenantId, subscriptionId: null, dueDays: Number(dueDays), taxAmount: Number(taxAmount),
      idempotencyKey: crypto.randomUUID(),
    })).data,
    onSuccess: async () => {
      setError(""); setFeedback("Invoice issued and recorded in the billing ledger.");
      setShowCreate(false); setTenantId(""); setTaxAmount("0");
      await cache.invalidateQueries({ queryKey: ["platform-billing-invoices"] });
    },
    onError: (cause: any) => {
      const message = cause?.response?.data?.message ?? cause?.response?.data?.code;
      setError(message ? String(message) : "Invoice issuance failed. Check the selected tenant subscription and administrator access.");
    },
  });
  const voidInvoice = useMutation({
    mutationFn: (id: string) => platformApi.post(`/platform/billing/invoices/${id}/void`),
    onSuccess: async () => {
      setFeedback("Unpaid invoice voided."); setError(""); setSelected(null);
      await cache.invalidateQueries({ queryKey: ["platform-billing-invoices"] });
    },
    onError: (cause: any) => setError(cause?.response?.data?.message ?? "Invoice could not be voided. Paid invoices require a credit-note/refund workflow."),
  });

  const items = invoices.data?.items ?? [];
  const selectedTenant = tenants.data?.items.find((tenant) => tenant.id === tenantId);
  const refresh = () => { invoices.refetch(); tenants.refetch(); };

  return <section className="platform-admin-page">
    <header className="platform-admin-heading">
      <div><div className="platform-kicker"><FileText size={14}/> BILLING & RECONCILIATION</div><h1>Invoices<em>.</em></h1><p>Issue and review subscription invoices. Payment collection and tax calculation are handled separately.</p></div>
      <div className="module-heading-actions">
        <button className="platform-admin-secondary" onClick={refresh} disabled={invoices.isFetching || tenants.isFetching}><RefreshCw size={14}/> Refresh</button>
        <button className="platform-admin-primary" onClick={() => { setError(""); setFeedback(""); setShowCreate(true); }}><Plus size={14}/> Issue invoice</button>
      </div>
    </header>

    <div className="platform-admin-summary">
      <div><FileText size={18}/><strong>{invoices.data?.total ?? "—"}</strong><span>Invoices</span></div>
      <div><ShieldAlert size={18}/><strong>{items.filter((item) => ["Issued", "Overdue", "PartiallyPaid"].includes(item.status)).length}</strong><span>Outstanding</span></div>
      <div><FileText size={18}/><strong>{items.filter((item) => item.status === "Paid").length}</strong><span>Paid</span></div>
    </div>

    {feedback && <div className="platform-admin-feedback">{feedback}</div>}
    {error && !showCreate && <div className="platform-admin-error"><ShieldAlert size={15}/>{error}</div>}
    {invoices.isError || tenants.isError ? <div className="platform-admin-empty platform-admin-failed"><ShieldAlert size={22}/><strong>Billing records unavailable</strong><span>Verify the backend migration 024 deployment and platform-admin access. No sample invoices are displayed.</span><button className="platform-admin-secondary" onClick={refresh}>Retry</button></div> : invoices.isLoading || tenants.isLoading ? <div className="platform-admin-empty">Loading billing records…</div> : <>
      <div className="platform-admin-toolbar"><label>Invoice status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="Issued">Issued</option><option value="PartiallyPaid">Partially paid</option><option value="Paid">Paid</option><option value="Overdue">Overdue</option><option value="Void">Void</option></select></label></div>
      <div className="platform-admin-table-wrap"><table><thead><tr><th>Invoice</th><th>Tenant</th><th>Issued</th><th>Due</th><th>Total</th><th>Outstanding</th><th>Status</th><th/></tr></thead><tbody>
        {items.map((invoice) => <tr key={invoice.id}>
          <td><button className="text-link" onClick={async () => { setError(""); try { const detail = (await platformApi.get<Invoice>(`/platform/billing/invoices/${invoice.id}`)).data; setSelected(detail); } catch { setError("Invoice detail could not be loaded."); } }}>{invoice.invoiceNumber}</button><br/><small>{invoice.description}</small></td>
          <td><strong>{invoice.tenantName}</strong><br/><small>{invoice.tenantCode}</small></td>
          <td>{date(invoice.issuedAt)}</td><td>{date(invoice.dueAt)}</td>
          <td>{money(invoice.total, invoice.currency)}</td><td>{money(invoice.outstandingAmount, invoice.currency)}</td>
          <td><span className={`attendance-status ${invoice.status === "Paid" ? "approved" : invoice.status === "Overdue" ? "rejected" : invoice.status === "Void" ? "neutral" : "pending"}`}>{invoice.status}</span></td>
          <td>{invoice.status !== "Paid" && invoice.status !== "Void" && invoice.paidAmount === 0 ? <button className="platform-admin-secondary" onClick={() => voidInvoice.mutate(invoice.id)} disabled={voidInvoice.isPending}>Void</button> : null}</td>
        </tr>)}
        {!items.length && <tr><td colSpan={8}>No invoices found.</td></tr>}
      </tbody></table></div>
    </>}

    {showCreate && <div className="module-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false); }}>
      <form className="platform-admin-modal" onSubmit={(event) => { event.preventDefault(); setError(""); create.mutate(); }}>
        <header><div><span>NEW BILLING RECORD</span><h2>Issue subscription invoice</h2></div><button type="button" className="icon-button" onClick={() => setShowCreate(false)} aria-label="Close"><X size={18}/></button></header>
        <div className="platform-admin-form-grid">
          <label>Tenant<select required value={tenantId} onChange={(event) => setTenantId(event.target.value)}><option value="">Select tenant</option>{(tenants.data?.items ?? []).map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name} · {tenant.code}</option>)}</select></label>
          <label>Payment due (days)<input required type="number" min="1" max="90" value={dueDays} onChange={(event) => setDueDays(event.target.value)}/></label>
          <label>Tax amount (manual)<input required type="number" min="0" step="0.01" value={taxAmount} onChange={(event) => setTaxAmount(event.target.value)}/></label>
        </div>
        {selectedTenant && <p className="hr-policy-note">Subscription: {selectedTenant.subscription?.planName ?? "Not assigned"} · {selectedTenant.subscription?.billingCycle ?? "—"} · {selectedTenant.subscription?.status ?? "—"}</p>}
        <p className="hr-policy-note">The invoice snapshots the current plan price. Tax is entered explicitly; this screen does not calculate GST or certify tax-invoice compliance. Trial plans with zero price cannot be invoiced.</p>
        {error && <div className="platform-admin-error"><ShieldAlert size={15}/>{error}</div>}
        <div className="platform-admin-modal-actions"><button type="button" className="platform-admin-secondary" onClick={() => setShowCreate(false)}>Cancel</button><button type="submit" className="platform-admin-primary" disabled={create.isPending || !tenantId}>{create.isPending ? "Issuing…" : "Issue invoice"}</button></div>
      </form>
    </div>}

    {selected && <div className="module-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
      <div className="platform-admin-modal">
        <header><div><span>INVOICE DETAIL</span><h2>{selected.invoiceNumber}</h2></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close"><X size={18}/></button></header>
        <div className="platform-admin-detail-grid"><div><span>Tenant</span><strong>{selected.tenantName}</strong></div><div><span>Status</span><strong>{selected.status}</strong></div><div><span>Subtotal</span><strong>{money(selected.subtotal, selected.currency)}</strong></div><div><span>Tax</span><strong>{money(selected.taxAmount, selected.currency)}</strong></div><div><span>Total</span><strong>{money(selected.total, selected.currency)}</strong></div><div><span>Paid</span><strong>{money(selected.paidAmount, selected.currency)}</strong></div><div><span>Outstanding</span><strong>{money(selected.outstandingAmount, selected.currency)}</strong></div><div><span>Due</span><strong>{date(selected.dueAt)}</strong></div></div>
        <p className="hr-policy-note">Razorpay checkout is available to authorized tenant billing users. Invoice balances change only after server-side signature verification and a captured-payment status check.</p>
        <div className="platform-admin-modal-actions"><button className="platform-admin-secondary" onClick={() => setSelected(null)}>Close</button></div>
      </div>
    </div>}
  </section>;
}
