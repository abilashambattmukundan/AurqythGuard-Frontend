import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, FileWarning, MessageSquare, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";

type Row = Record<string, unknown>;
function rowsOf(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[];
  if (data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items))
    return (data as { items: Row[] }).items;
  return [];
}
function val(row: Row, ...keys: string[]): string {
  for (const key of keys) if (row[key] !== undefined && row[key] !== null && row[key] !== "") return String(row[key]);
  return "—";
}
function apiError(error: unknown): string {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: { message?: string; title?: string } } }).response;
    return response?.data?.message ?? response?.data?.title ?? "The server rejected this investigation workflow.";
  }
  return error instanceof Error ? error.message : "The investigation workflow failed.";
}

export default function InvestigationLifecyclePanel({ investigationId }: { investigationId: string }) {
  const client = useQueryClient();
  const [signal, setSignal] = useState({ category: "Attendance anomaly", severity: "Medium", description: "", source: "Manual review" });
  const [employeeRequest, setEmployeeRequest] = useState({ personId: "", question: "", dueAt: "" });
  const [customerRequest, setCustomerRequest] = useState({ personId: "", question: "", dueAt: "" });
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [appealNotes, setAppealNotes] = useState<Record<string, string>>({});
  const [cancellationNotes, setCancellationNotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");

  const riskQuery = useQuery({ queryKey: ["investigation-risk-signals", investigationId], queryFn: async () => rowsOf((await api.get(`/support/investigations/${encodeURIComponent(investigationId)}/risk-signals`)).data) });
  const explanationsQuery = useQuery({ queryKey: ["investigation-explanations", investigationId], queryFn: async () => rowsOf((await api.get(`/support/investigations/${encodeURIComponent(investigationId)}/explanation-requests`)).data) });
  const confirmationsQuery = useQuery({ queryKey: ["investigation-confirmations", investigationId], queryFn: async () => rowsOf((await api.get(`/support/investigations/${encodeURIComponent(investigationId)}/customer-confirmations`)).data) });
  const appealsQuery = useQuery({ queryKey: ["investigation-appeals", investigationId], queryFn: async () => rowsOf((await api.get(`/support/investigations/${encodeURIComponent(investigationId)}/appeals`)).data) });
  const refresh = async () => Promise.all([
    client.invalidateQueries({ queryKey: ["investigation-risk-signals", investigationId] }),
    client.invalidateQueries({ queryKey: ["investigation-explanations", investigationId] }),
    client.invalidateQueries({ queryKey: ["investigation-confirmations", investigationId] }),
    client.invalidateQueries({ queryKey: ["investigation-appeals", investigationId] }),
    client.invalidateQueries({ queryKey: ["investigation-case", investigationId] }),
  ]);

  const createSignal = useMutation({ mutationFn: async () => {
    if (!signal.description.trim()) throw new Error("Describe the factual risk signal.");
    return api.post(`/support/investigations/${encodeURIComponent(investigationId)}/risk-signals`, signal);
  }, onSuccess: async () => { setSignal(v => ({ ...v, description: "" })); setNotice("Risk signal recorded for human review."); await refresh(); } });
  const reviewSignal = useMutation({ mutationFn: async ({ id, action }: { id: string; action: string }) => {
    const note = (reviewNotes[id] ?? "").trim();
    if (!note) throw new Error("A review note is required.");
    return api.patch(`/support/investigations/${encodeURIComponent(investigationId)}/risk-signals/${encodeURIComponent(id)}/review`, { action, note });
  }, onSuccess: refresh });
  const createExplanation = useMutation({ mutationFn: async () => {
    if (!employeeRequest.personId.trim() || !employeeRequest.question.trim() || !employeeRequest.dueAt) throw new Error("Employee ID, question and due date are required.");
    return api.post(`/support/investigations/${encodeURIComponent(investigationId)}/explanation-requests`, { personId: employeeRequest.personId, question: employeeRequest.question, dueAt: new Date(employeeRequest.dueAt).toISOString() });
  }, onSuccess: async () => { setEmployeeRequest({ personId: "", question: "", dueAt: "" }); setNotice("Employee explanation request sent to the assigned employee account."); await refresh(); } });
  const createConfirmation = useMutation({ mutationFn: async () => {
    if (!customerRequest.personId.trim() || !customerRequest.question.trim() || !customerRequest.dueAt) throw new Error("Customer ID, question and due date are required.");
    return api.post(`/support/investigations/${encodeURIComponent(investigationId)}/customer-confirmations`, { personId: customerRequest.personId, question: customerRequest.question, dueAt: new Date(customerRequest.dueAt).toISOString() });
  }, onSuccess: async () => { setCustomerRequest({ personId: "", question: "", dueAt: "" }); setNotice("Customer confirmation request created."); await refresh(); } });
  const reviewAppeal = useMutation({ mutationFn: async ({ id, decision }: { id: string; decision: string }) => {
    const note = (appealNotes[id] ?? "").trim();
    if (!note) throw new Error("A review note is required.");
    return api.post(`/support/investigation-appeals/${encodeURIComponent(id)}/review`, { decision, note });
  }, onSuccess: refresh });
  const cancelRequest = useMutation({ mutationFn: async ({ id, kind }: { id: string; kind: "employee" | "customer" }) => {
    const reason = (cancellationNotes[id] ?? "").trim();
    if (!reason) throw new Error("A cancellation reason is required.");
    const path = kind === "employee" ? "investigation-explanations" : "investigation-confirmations";
    return api.post(`/support/${path}/${encodeURIComponent(id)}/cancel`, { reason });
  }, onSuccess: async (_data, vars) => {
    setCancellationNotes(v => ({ ...v, [vars.id]: "" }));
    setNotice("Request cancelled with an audit reason.");
    await refresh();
  }});

  const errors = [createSignal.error, reviewSignal.error, createExplanation.error, createConfirmation.error, reviewAppeal.error, cancelRequest.error].filter(Boolean);
  return <section className="investigation-panel investigation-lifecycle-panel">
    <div className="module-heading"><div><div className="module-kicker"><ShieldCheck size={13}/> CASE GOVERNANCE</div><h2>Risk, responses & appeals</h2><p>Human-reviewed case signals, employee explanations, customer confirmations and appeal decisions.</p></div><button className="module-refresh" type="button" onClick={() => { void refresh(); }}>Refresh</button></div>
    <div className="investigation-lifecycle-grid">
      <div>
        <h3><AlertTriangle size={14}/> Risk signals</h3>
        <form className="investigation-note-form" onSubmit={e => { e.preventDefault(); createSignal.mutate(); }}>
          <label>Category<input maxLength={80} value={signal.category} onChange={e => setSignal(v => ({ ...v, category: e.target.value }))}/></label>
          <label>Severity<select value={signal.severity} onChange={e => setSignal(v => ({ ...v, severity: e.target.value }))}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
          <label>Description<textarea required maxLength={2000} value={signal.description} onChange={e => setSignal(v => ({ ...v, description: e.target.value }))}/></label>
          <label>Source<input maxLength={120} value={signal.source} onChange={e => setSignal(v => ({ ...v, source: e.target.value }))}/></label>
          <button className="module-create" disabled={createSignal.isPending}>Record signal</button>
        </form>
        {riskQuery.isLoading ? <p className="platform-loading">Loading risk signals…</p> : riskQuery.isError ? <p className="customer-action-error">Risk signals could not be loaded. Check investigation permissions.</p> : (riskQuery.data ?? []).length === 0 ? <p className="platform-loading">No risk signals have been recorded.</p> : (riskQuery.data ?? []).map(row => <article className="investigation-evidence" key={val(row,"id")}><strong>{val(row,"severity")} · {val(row,"category")}</strong><span>{val(row,"description")}</span><small>{val(row,"source")} · {val(row,"status")}</small>{val(row,"status")==="Open" && <><textarea aria-label="Risk signal review note" placeholder="Review note" value={reviewNotes[val(row,"id")] ?? ""} onChange={e => setReviewNotes(v => ({ ...v, [val(row,"id")]: e.target.value }))}/><div className="module-toolbar"><button className="module-refresh" type="button" onClick={() => reviewSignal.mutate({id:val(row,"id"),action:"acknowledge"})}>Acknowledge</button><button className="module-refresh" type="button" onClick={() => reviewSignal.mutate({id:val(row,"id"),action:"dismiss"})}>Dismiss</button><button className="module-create" type="button" onClick={() => reviewSignal.mutate({id:val(row,"id"),action:"resolve"})}>Resolve</button></div></>}</article>)}
      </div>
      <div>
        <h3><MessageSquare size={14}/> Employee explanation</h3>
        <form className="investigation-note-form" onSubmit={e => { e.preventDefault(); createExplanation.mutate(); }}>
          <label>Employee ID<input required value={employeeRequest.personId} onChange={e => setEmployeeRequest(v => ({ ...v, personId: e.target.value }))}/></label>
          <label>Question<textarea required maxLength={2000} value={employeeRequest.question} onChange={e => setEmployeeRequest(v => ({ ...v, question: e.target.value }))}/></label>
          <label>Due by<input required type="datetime-local" value={employeeRequest.dueAt} onChange={e => setEmployeeRequest(v => ({ ...v, dueAt: e.target.value }))}/></label>
          <button className="module-create" disabled={createExplanation.isPending}>Request explanation</button>
        </form>
        {explanationsQuery.isLoading ? <p className="platform-loading">Loading employee response history…</p> : explanationsQuery.isError ? <p className="customer-action-error">Employee request history is unavailable. Check investigation permissions.</p> : (explanationsQuery.data ?? []).length === 0 ? <p className="platform-loading">No employee explanation requests yet.</p> : (explanationsQuery.data ?? []).map(row => <article className="investigation-evidence" key={val(row,"id")}><strong>{val(row,"status")} · Employee {val(row,"employeeId")}</strong><span>{val(row,"question")}</span><small>Requested {new Date(val(row,"createdAt")).toLocaleString()} · Due {new Date(val(row,"dueAt")).toLocaleString()}</small>{val(row,"response")!=="—" && <p><b>Employee response:</b> {val(row,"response")}</p>}{val(row,"cancelledAt")!=="—" && <small>Cancelled {new Date(val(row,"cancelledAt")).toLocaleString()} · {val(row,"cancellationReason")}</small>}{val(row,"status")==="Pending" && <><label>Cancellation reason<textarea required maxLength={1000} value={cancellationNotes[val(row,"id")]??""} onChange={e=>setCancellationNotes(v=>({...v,[val(row,"id")]:e.target.value}))}/></label><button type="button" className="module-refresh" disabled={cancelRequest.isPending||!(cancellationNotes[val(row,"id")]??"").trim()} onClick={()=>cancelRequest.mutate({id:val(row,"id"),kind:"employee"})}>Cancel request</button></>}</article>)}
        <h3><FileWarning size={14}/> Customer confirmation</h3>
        <form className="investigation-note-form" onSubmit={e => { e.preventDefault(); createConfirmation.mutate(); }}>
          <label>Customer ID<input required value={customerRequest.personId} onChange={e => setCustomerRequest(v => ({ ...v, personId: e.target.value }))}/></label>
          <label>Question<textarea required maxLength={2000} value={customerRequest.question} onChange={e => setCustomerRequest(v => ({ ...v, question: e.target.value }))}/></label>
          <label>Due by<input required type="datetime-local" value={customerRequest.dueAt} onChange={e => setCustomerRequest(v => ({ ...v, dueAt: e.target.value }))}/></label>
          <button className="module-create" disabled={createConfirmation.isPending}>Request confirmation</button>
        </form>
        {confirmationsQuery.isLoading ? <p className="platform-loading">Loading customer response history…</p> : confirmationsQuery.isError ? <p className="customer-action-error">Customer confirmation history is unavailable. Check investigation permissions.</p> : (confirmationsQuery.data ?? []).length === 0 ? <p className="platform-loading">No customer confirmation requests yet.</p> : (confirmationsQuery.data ?? []).map(row => <article className="investigation-evidence" key={val(row,"id")}><strong>{val(row,"status")} · Customer {val(row,"customerId")}</strong><span>{val(row,"question")}</span><small>Requested {new Date(val(row,"createdAt")).toLocaleString()} · Due {new Date(val(row,"dueAt")).toLocaleString()} · {val(row,"status")==="Pending"?"Awaiting response":val(row,"status")==="Cancelled"?"Cancelled":val(row,"status")==="Expired"?"Expired":val(row,"confirmed")==="true"?"Confirmed":"Not confirmed"}</small>{val(row,"response")!=="—" && <p><b>Customer response:</b> {val(row,"response")}</p>}{val(row,"cancelledAt")!=="—" && <small>Cancelled {new Date(val(row,"cancelledAt")).toLocaleString()} · {val(row,"cancellationReason")}</small>}{val(row,"status")==="Pending" && <><label>Cancellation reason<textarea required maxLength={1000} value={cancellationNotes[val(row,"id")]??""} onChange={e=>setCancellationNotes(v=>({...v,[val(row,"id")]:e.target.value}))}/></label><button type="button" className="module-refresh" disabled={cancelRequest.isPending||!(cancellationNotes[val(row,"id")]??"").trim()} onClick={()=>cancelRequest.mutate({id:val(row,"id"),kind:"customer"})}>Cancel request</button></>}</article>)}
      </div>
      <div>
        <h3><CheckCircle2 size={14}/> Employee appeals</h3>
        {appealsQuery.isLoading ? <p className="platform-loading">Loading appeals…</p> : appealsQuery.isError ? <p className="customer-action-error">Appeals could not be loaded. Check investigation permissions.</p> : (appealsQuery.data ?? []).length === 0 ? <p className="platform-loading">No employee appeals have been submitted.</p> : (appealsQuery.data ?? []).map(row => <article className="investigation-evidence" key={val(row,"id")}><strong>{val(row,"status")} · Employee {val(row,"employeeId")}</strong><span>{val(row,"grounds")}</span>{val(row,"status")==="Submitted" && <><textarea aria-label="Appeal review note" placeholder="Decision rationale" value={appealNotes[val(row,"id")] ?? ""} onChange={e => setAppealNotes(v => ({ ...v, [val(row,"id")]: e.target.value }))}/><div className="module-toolbar"><button className="module-create" type="button" onClick={() => reviewAppeal.mutate({id:val(row,"id"),decision:"accept"})}>Accept</button><button className="module-refresh" type="button" onClick={() => reviewAppeal.mutate({id:val(row,"id"),decision:"reject"})}>Reject</button></div></>}</article>)}
      </div>
    </div>
    {notice && <p className="customer-action-success">{notice}</p>}
    {errors.length>0 && <p className="customer-action-error">{apiError(errors[0])}</p>}
    <p className="hr-policy-note">Risk signals are human-reviewed operational indicators, not automated fraud findings. No disciplinary outcome is generated by these workflows.</p>
  </section>;
}
