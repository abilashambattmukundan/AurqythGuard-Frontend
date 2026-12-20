import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, RefreshCw, ShieldAlert, CreditCard, LoaderCircle } from "lucide-react";
import { api } from "../../lib/api";

type Invoice = { id: string; invoiceNumber: string; currency: string; description: string; subtotal: number; taxAmount: number; total: number; paidAmount: number; outstandingAmount: number; issuedAt: string; dueAt: string; paidAt?: string | null; status: string };
type Payment = { provider: string; amount: number; currency: string; status: string; createdAtProvider: string; capturedAt?: string | null; failedAt?: string | null; failureCode?: string | null };
type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
type RazorpayOrder = { keyId: string; orderId: string; amount: number; currency: string; invoiceId: string; invoiceNumber: string };
type CheckoutResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => { open: () => void }; } }

const money = (value: number, currency: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(value);
const date = (value: string) => new Date(value).toLocaleDateString();
const ensureRazorpay = () => new Promise<void>((resolve, reject) => {
  if (window.Razorpay) { resolve(); return; }
  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.async = true;
  script.onload = () => window.Razorpay ? resolve() : reject(new Error("Razorpay checkout did not initialize."));
  script.onerror = () => reject(new Error("Unable to load Razorpay checkout."));
  document.head.appendChild(script);
});

export default function TenantBillingInvoicesPage() {
  const cache = useQueryClient();
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const query = useQuery({
    queryKey: ["tenant-billing-invoices"],
    queryFn: async () => (await api.get<Page<Invoice>>("/billing/invoices", { params: { page: 1, pageSize: 100 } })).data,
    retry: false,
  });
  const payments = useQuery({
    queryKey: ["tenant-billing-payments", selected?.id],
    queryFn: async () => (await api.get<{ items: Payment[] }>(`/billing/invoices/${selected!.id}/payments`)).data.items,
    enabled: !!selected,
    retry: false,
  });
  const checkout = useMutation({
    mutationFn: async (invoice: Invoice) => {
      const order = (await api.post<RazorpayOrder>(`/billing/invoices/${invoice.id}/razorpay/order`, {
        idempotencyKey: crypto.randomUUID(),
      })).data;
      await ensureRazorpay();
      if (!window.Razorpay) throw new Error("Razorpay checkout is unavailable.");
      const instance = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "AurqythGuard",
        description: invoice.description,
        order_id: order.orderId,
        theme: { color: "#2563eb" },
        handler: async (response: CheckoutResponse) => {
          try {
            await api.post("/billing/razorpay/verify", {
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            setError("");
            setFeedback("Payment verified by the server and reconciled with this invoice.");
            await cache.invalidateQueries({ queryKey: ["tenant-billing-invoices"] });
            await cache.invalidateQueries({ queryKey: ["tenant-billing-payments", invoice.id] });
            const refreshed = (await api.get<Invoice>(`/billing/invoices/${invoice.id}`)).data;
            setSelected(refreshed);
          } catch {
            setError("Checkout returned a response, but server verification did not complete. Do not retry blindly; refresh the invoice or contact support.");
          }
        },
        modal: { ondismiss: () => setFeedback("Checkout closed. No payment success has been assumed.") },
      });
      instance.open();
      return order;
    },
    onMutate: () => { setError(""); setFeedback(""); },
    onError: (cause: any) => setError(cause?.response?.data?.detail ?? cause?.response?.data?.message ?? cause?.message ?? "Could not start Razorpay checkout."),
  });
  const loadDetail = async (id: string) => {
    setError(""); setFeedback("");
    try { setSelected((await api.get<Invoice>(`/billing/invoices/${id}`)).data); }
    catch { setError("Invoice details could not be loaded."); }
  };
  const items = query.data?.items ?? [];
  const refresh = async () => {
    await query.refetch();
    if (selected) {
      const detail = await api.get<Invoice>(`/billing/invoices/${selected.id}`);
      setSelected(detail.data);
      await cache.invalidateQueries({ queryKey: ["tenant-billing-payments", selected.id] });
    }
  };

  return <section className="platform-admin-page">
    <header className="platform-admin-heading">
      <div><div className="platform-kicker"><FileText size={14}/> ACCOUNT & BILLING</div><h1>Invoices<em>.</em></h1><p>Review subscription invoices, pay outstanding balances and track verified transactions.</p></div>
      <button className="platform-admin-secondary" onClick={refresh} disabled={query.isFetching}><RefreshCw size={14}/> Refresh</button>
    </header>
    <div className="platform-admin-summary">
      <div><FileText size={18}/><strong>{query.data?.total ?? "—"}</strong><span>Invoices</span></div>
      <div><ShieldAlert size={18}/><strong>{items.filter((item) => ["Issued", "Overdue", "PartiallyPaid"].includes(item.status)).length}</strong><span>Outstanding</span></div>
      <div><FileText size={18}/><strong>{items.filter((item) => item.status === "Paid").length}</strong><span>Paid</span></div>
    </div>
    {feedback && <div className="platform-admin-feedback">{feedback}</div>}
    {error && <div className="platform-admin-error"><ShieldAlert size={15}/>{error}</div>}
    {query.isError ? <div className="platform-admin-empty platform-admin-failed"><ShieldAlert size={22}/><strong>Billing records unavailable</strong><span>Invoice access requires the tenant billing permission and backend billing deployment.</span><button className="platform-admin-secondary" onClick={() => query.refetch()}>Retry</button></div> : query.isLoading ? <div className="platform-admin-empty">Loading invoices…</div> :
      <div className="platform-admin-table-wrap"><table><thead><tr><th>Invoice</th><th>Issued</th><th>Due</th><th>Total</th><th>Paid</th><th>Outstanding</th><th>Status</th><th/></tr></thead><tbody>
        {items.map((invoice) => <tr key={invoice.id}>
          <td><button className="text-link" onClick={() => loadDetail(invoice.id)}>{invoice.invoiceNumber}</button><br/><small>{invoice.description}</small></td>
          <td>{date(invoice.issuedAt)}</td><td>{date(invoice.dueAt)}</td>
          <td>{money(invoice.total, invoice.currency)}</td><td>{money(invoice.paidAmount, invoice.currency)}</td><td>{money(invoice.outstandingAmount, invoice.currency)}</td>
          <td><span className={`attendance-status ${invoice.status === "Paid" ? "approved" : invoice.status === "Overdue" ? "rejected" : invoice.status === "Void" ? "neutral" : "pending"}`}>{invoice.status}</span></td>
          <td>{invoice.outstandingAmount > 0 && invoice.status !== "Void" ? <button className="platform-admin-primary" onClick={() => { setSelected(invoice); checkout.mutate(invoice); }} disabled={checkout.isPending}><CreditCard size={13}/> Pay</button> : null}</td>
        </tr>)}
        {!items.length && <tr><td colSpan={8}>No invoices have been issued to your organisation.</td></tr>}
      </tbody></table></div>}
    {selected && <div className="module-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
      <div className="platform-admin-modal">
        <header><div><span>INVOICE DETAIL</span><h2>{selected.invoiceNumber}</h2></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Close">×</button></header>
        <div className="platform-admin-detail-grid"><div><span>Description</span><strong>{selected.description}</strong></div><div><span>Status</span><strong>{selected.status}</strong></div><div><span>Subtotal</span><strong>{money(selected.subtotal, selected.currency)}</strong></div><div><span>Tax</span><strong>{money(selected.taxAmount, selected.currency)}</strong></div><div><span>Total</span><strong>{money(selected.total, selected.currency)}</strong></div><div><span>Paid</span><strong>{money(selected.paidAmount, selected.currency)}</strong></div><div><span>Outstanding</span><strong>{money(selected.outstandingAmount, selected.currency)}</strong></div><div><span>Due date</span><strong>{date(selected.dueAt)}</strong></div></div>
        <div className="platform-admin-modal-actions">
          {selected.outstandingAmount > 0 && selected.status !== "Void" ? <button className="platform-admin-primary" onClick={() => checkout.mutate(selected)} disabled={checkout.isPending}>{checkout.isPending ? <><LoaderCircle size={14}/> Preparing…</> : <><CreditCard size={14}/> Pay {money(selected.outstandingAmount, selected.currency)}</>}</button> : null}
          <button className="platform-admin-secondary" onClick={() => setSelected(null)}>Close</button>
        </div>
        <div className="billing-payment-history">
          <h3>Payment history</h3>
          {payments.isLoading ? <p>Loading transactions…</p> : payments.isError ? <p>Payment history is temporarily unavailable.</p> : !payments.data?.length ? <p>No payment attempts recorded.</p> :
            <div className="platform-admin-table-wrap"><table><thead><tr><th>Provider</th><th>Amount</th><th>Status</th><th>Recorded</th></tr></thead><tbody>
              {payments.data.map((payment, index) => <tr key={payment.provider + payment.createdAtProvider + index}><td>{payment.provider}</td><td>{money(payment.amount, payment.currency)}</td><td>{payment.status}</td><td>{date(payment.capturedAt ?? payment.failedAt ?? payment.createdAtProvider)}</td></tr>)}
            </tbody></table></div>}
        </div>
      </div>
    </div>}
  </section>;
}
