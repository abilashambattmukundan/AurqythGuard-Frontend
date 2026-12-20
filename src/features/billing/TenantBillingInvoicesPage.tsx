import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, RefreshCw, ShieldAlert } from "lucide-react";
import { api } from "../../lib/api";

type Invoice = { id: string; invoiceNumber: string; currency: string; description: string; subtotal: number; taxAmount: number; total: number; paidAmount: number; outstandingAmount: number; issuedAt: string; dueAt: string; paidAt?: string | null; status: string };
type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
const money = (value: number, currency: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(value);
const date = (value: string) => new Date(value).toLocaleDateString();

export default function TenantBillingInvoicesPage() {
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [error, setError] = useState("");
  const query = useQuery({
    queryKey: ["tenant-billing-invoices"],
    queryFn: async () => (await api.get<Page<Invoice>>("/billing/invoices", { params: { page: 1, pageSize: 100 } })).data,
    retry: false,
  });
  const loadDetail = async (id: string) => {
    setError("");
    try { setSelected((await api.get<Invoice>(`/billing/invoices/${id}`)).data); }
    catch { setError("Invoice details could not be loaded."); }
  };
  const items = query.data?.items ?? [];

  return <section className="platform-admin-page">
    <header className="platform-admin-heading">
      <div><div className="platform-kicker"><FileText size={14}/> ACCOUNT & BILLING</div><h1>Invoices<em>.</em></h1><p>Review your organisation's subscription invoices and outstanding balances.</p></div>
      <button className="platform-admin-secondary" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw size={14}/> Refresh</button>
    </header>
    <div className="platform-admin-summary">
      <div><FileText size={18}/><strong>{query.data?.total ?? "—"}</strong><span>Invoices</span></div>
      <div><ShieldAlert size={18}/><strong>{items.filter((item) => ["Issued", "Overdue", "PartiallyPaid"].includes(item.status)).length}</strong><span>Outstanding</span></div>
      <div><FileText size={18}/><strong>{items.filter((item) => item.status === "Paid").length}</strong><span>Paid</span></div>
    </div>
    {error && <div className="platform-admin-error"><ShieldAlert size={15}/>{error}</div>}
    {query.isError ? <div className="platform-admin-empty platform-admin-failed"><ShieldAlert size={22}/><strong>Billing records unavailable</strong><span>Invoice access requires the tenant billing permission and the backend billing migration.</span><button className="platform-admin-secondary" onClick={() => query.refetch()}>Retry</button></div> : query.isLoading ? <div className="platform-admin-empty">Loading invoices…</div> :
      <div className="platform-admin-table-wrap"><table><thead><tr><th>Invoice</th><th>Issued</th><th>Due</th><th>Total</th><th>Paid</th><th>Outstanding</th><th>Status</th></tr></thead><tbody>
        {items.map((invoice) => <tr key={invoice.id}>
          <td><button className="text-link" onClick={() => loadDetail(invoice.id)}>{invoice.invoiceNumber}</button><br/><small>{invoice.description}</small></td>
          <td>{date(invoice.issuedAt)}</td><td>{date(invoice.dueAt)}</td>
          <td>{money(invoice.total, invoice.currency)}</td><td>{money(invoice.paidAmount, invoice.currency)}</td><td>{money(invoice.outstandingAmount, invoice.currency)}</td>
          <td><span className={`attendance-status ${invoice.status === "Paid" ? "approved" : invoice.status === "Overdue" ? "rejected" : invoice.status === "Void" ? "neutral" : "pending"}`}>{invoice.status}</span></td>
        </tr>)}
        {!items.length && <tr><td colSpan={7}>No invoices have been issued to your organisation.</td></tr>}
      </tbody></table></div>}
    {selected && <div className="module-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
      <div className="platform-admin-modal">
        <header><div><span>INVOICE DETAIL</span><h2>{selected.invoiceNumber}</h2></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close">×</button></header>
        <div className="platform-admin-detail-grid"><div><span>Description</span><strong>{selected.description}</strong></div><div><span>Status</span><strong>{selected.status}</strong></div><div><span>Subtotal</span><strong>{money(selected.subtotal, selected.currency)}</strong></div><div><span>Tax</span><strong>{money(selected.taxAmount, selected.currency)}</strong></div><div><span>Total</span><strong>{money(selected.total, selected.currency)}</strong></div><div><span>Paid</span><strong>{money(selected.paidAmount, selected.currency)}</strong></div><div><span>Outstanding</span><strong>{money(selected.outstandingAmount, selected.currency)}</strong></div><div><span>Due date</span><strong>{date(selected.dueAt)}</strong></div></div>
        <p className="hr-policy-note">Online payment is not yet enabled. This page provides invoice visibility only; do not treat a bank transfer or browser callback as a confirmed payment.</p>
        <div className="platform-admin-modal-actions"><button className="platform-admin-secondary" onClick={() => setSelected(null)}>Close</button></div>
      </div>
    </div>}
  </section>;
}
