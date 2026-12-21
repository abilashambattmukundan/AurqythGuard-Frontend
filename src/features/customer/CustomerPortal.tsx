import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Building2, CheckCircle2, Clock3, FileCheck2, MapPin, MessageSquare, ShieldCheck, X } from "lucide-react";
import { api } from "../../lib/api";
import CustomerVisitVerification from "./CustomerVisitVerification";
import CustomerInvestigationConfirmations from "./CustomerInvestigationConfirmations";

type Row = Record<string, unknown>;
function rowsOf(value: unknown): Row[] {
  if (Array.isArray(value)) return value as Row[];
  if (value && typeof value === "object") {
    const v = value as { items?: unknown; data?: unknown };
    if (Array.isArray(v.items)) return v.items as Row[];
    if (Array.isArray(v.data)) return v.data as Row[];
  }
  return [];
}
function textOf(row: Row, ...keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== null && value !== "") return typeof value === "object" ? "Details" : String(value);
  }
  return "—";
}

export default function CustomerPortal({ activeSection }: { activeSection: string }) {
  const [tab, setTab] = useState<"visits" | "locations" | "profile">("visits");
  const [editingContact, setEditingContact] = useState(false);
  const [action, setAction] = useState<{ visitId: string; kind: "reject" | "feedback" | "report" } | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [verificationVisit, setVerificationVisit] = useState<{ id: string; employeeName: string } | null>(null);
  const [contact, setContact] = useState({ fullName: "", email: "", phone: "" });
  const queryClient = useQueryClient();

  useEffect(() => {
    if (activeSection === "Business locations") setTab("locations");
    else if (activeSection === "Business profile") setTab("profile");
    else if (activeSection === "Visit history") setTab("visits");
  }, [activeSection]);

  const endpoint = tab === "visits" ? "/customer/visits" : tab === "locations" ? "/customer/locations" : "/customer/profile";
  const dataQuery = useQuery({ queryKey: ["customer-portal", tab], queryFn: async () => (await api.get(endpoint)).data });
  const summaryQuery = useQuery({ queryKey: ["customer-portal", "summary"], queryFn: async () => (await api.get("/customer/summary")).data });
  const data = dataQuery.data as Row | undefined;
  const summary = (summaryQuery.data ?? {}) as Row;
  const rows = useMemo(() => rowsOf(dataQuery.data), [dataQuery.data]);

  useEffect(() => {
    if (tab === "profile" && data) {
      setContact({ fullName: textOf(data, "fullName") === "—" ? "" : textOf(data, "fullName"),
        email: textOf(data, "email") === "—" ? "" : textOf(data, "email"),
        phone: textOf(data, "phone") === "—" ? "" : textOf(data, "phone") });
    }
  }, [tab, data]);

  const responseMutation = useMutation({
    mutationFn: async () => api.post(`/customer/visits/${action!.visitId}/${action!.kind}`, { message: actionMessage.trim() }),
    onSuccess: async () => { setAction(null); setActionMessage(""); await queryClient.invalidateQueries({ queryKey: ["customer-portal"] }); },
  });
  const profileMutation = useMutation({
    mutationFn: async () => api.patch("/customer/profile/contact", contact),
    onSuccess: async () => {
      setEditingContact(false);
      await queryClient.invalidateQueries({ queryKey: ["customer-portal"] });
    },
  });
  const submitContact = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); profileMutation.mutate(); };

  const confirmed = textOf(summary, "completedVisits");
  const pending = textOf(summary, "upcomingVisits");
  const locations = textOf(summary, "registeredLocations");

  return <div className="customer-portal">
    <div className="customer-hero"><div><div className="customer-kicker"><ShieldCheck size={14}/> SECURE CUSTOMER SPACE</div><h1>Your business, <em>verified.</em></h1><p>Review field-service visits, view your assigned business location and manage your verified customer contact details.</p></div><div className="customer-verified"><BadgeCheck size={19}/><span><strong>Secure customer access</strong><small>Verification status</small></span></div></div>
    <div className="customer-stats"><div><span>Completed visits</span><strong>{confirmed}</strong><small><CheckCircle2 size={12}/> From your account</small></div><div><span>Upcoming visits</span><strong>{pending}</strong><small className="customer-warn"><Clock3 size={12}/> Scheduled activity</small></div><div><span>Registered locations</span><strong>{locations}</strong><small><Building2 size={12}/> Assigned branch</small></div></div>
    <div className="customer-tabs">{(["visits", "locations", "profile"] as const).map(t => <button className={tab === t ? "selected" : ""} onClick={() => setTab(t)} key={t}>{t === "visits" ? "Visit history" : t === "locations" ? "Business locations" : "Business profile"}</button>)}</div>
    <section className="customer-card">
      <div className="customer-card-head"><div><h2>{tab === "visits" ? "Your field-service visits" : tab === "locations" ? "Your assigned location" : "Customer contact profile"}</h2><p>{tab === "visits" ? "Visits assigned to your authenticated customer account." : tab === "locations" ? "Your currently assigned active branch." : "Maintain the contact details used for customer verification."}</p></div></div>
      {dataQuery.isLoading ? <div className="customer-loading">Loading secure account data…</div>
      : dataQuery.isError ? <div className="customer-loading customer-load-error">We couldn't retrieve this information. Please try again.<button onClick={() => dataQuery.refetch()}>Retry</button></div>
      : tab === "visits" ? (rows.length ? rows.map((visit, index) => <div className="customer-visit" key={String(visit.id ?? index)}>
          <div className="customer-visit-icon"><MapPin size={17}/></div><div className="customer-visit-main"><strong>{textOf(visit, "employeeName")}</strong><span>{textOf(visit, "title")}</span><small>{textOf(visit, "plannedAt")}</small></div>
          <span className={`customer-status ${textOf(visit, "state") === "Completed" ? "done" : "pending"}`}>{textOf(visit, "state")}</span>
          <div className="customer-visit-actions"><button className="customer-feedback" onClick={() => setVerificationVisit({ id: String(visit.id), employeeName: textOf(visit, "employeeName") })}>Verify visit <ShieldCheck size={13}/></button><button className="customer-feedback" onClick={() => { setAction({ visitId: String(visit.id), kind: "feedback" }); setActionMessage(""); }}>Feedback <MessageSquare size={13}/></button><button className="customer-feedback" onClick={() => { setAction({ visitId: String(visit.id), kind: "report" }); setActionMessage(""); }}>Report</button><button className="customer-reject" onClick={() => { setAction({ visitId: String(visit.id), kind: "reject" }); setActionMessage(""); }}>Reject</button></div>
        </div>) : <div className="customer-loading">No visits are currently assigned to this account.</div>)
      : tab === "locations" ? (rows.length ? rows.map((location, index) => <div className="customer-location" key={String(location.id ?? index)}><Building2 size={19}/><div><strong>{textOf(location, "name")}</strong><span>{textOf(location, "code")} · {textOf(location, "timeZoneId")}</span></div><BadgeCheck size={17}/></div>) : <div className="customer-loading">No active branch location is currently assigned.</div>)
      : <><div className="customer-location"><FileCheck2 size={19}/><div><strong>{textOf(data ?? {}, "fullName")}</strong><span>{textOf(data ?? {}, "customerCode")}</span></div><BadgeCheck size={17}/></div>
        {!editingContact ? <><div className="customer-contact-summary"><strong>{textOf(data ?? {}, "fullName")}</strong><span>{textOf(data ?? {}, "email")} · {textOf(data ?? {}, "phone")}</span></div><button className="customer-outline" onClick={() => setEditingContact(true)}>Update contact details</button></>
        : <form className="customer-contact-form" onSubmit={submitContact}><label>Contact name<input required maxLength={160} value={contact.fullName} onChange={e => setContact(v => ({ ...v, fullName: e.target.value }))}/></label><label>Email<input type="email" maxLength={254} value={contact.email} onChange={e => setContact(v => ({ ...v, email: e.target.value }))}/></label><label>Phone<input type="tel" maxLength={32} value={contact.phone} onChange={e => setContact(v => ({ ...v, phone: e.target.value }))}/></label><div><button type="button" className="module-cancel" onClick={() => setEditingContact(false)}>Cancel</button><button type="submit" className="customer-confirm" disabled={profileMutation.isPending}>{profileMutation.isPending ? "Saving…" : "Save contact details"}</button></div>{profileMutation.isError && <small className="customer-action-error">Contact details could not be updated.</small>}</form>}
      </>}
    </section>
    <CustomerInvestigationConfirmations />
    <div className="customer-footnote"><ShieldCheck size={14}/> Contact changes and customer visit responses are audited. Changing an email address or phone number requires verification again.</div>
    {verificationVisit && <CustomerVisitVerification visitId={verificationVisit.id} employeeName={verificationVisit.employeeName} onClose={() => setVerificationVisit(null)} onVerified={async () => { setVerificationVisit(null); await queryClient.invalidateQueries({ queryKey: ["customer-portal"] }); }}/>}
    {action && <div className="module-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setAction(null); }}><section className="module-modal customer-action-modal" role="dialog" aria-modal="true" aria-labelledby="customer-response-title"><div className="module-modal-head"><div><span>CUSTOMER RESPONSE</span><h2 id="customer-response-title">{action.kind === "reject" ? "Reject visit claim" : action.kind === "feedback" ? "Share visit feedback" : "Report an incorrect visit"}</h2></div><button className="icon-button" onClick={() => setAction(null)} aria-label="Close"><X size={17}/></button></div><form onSubmit={e => { e.preventDefault(); responseMutation.mutate(); }}><label className="customer-action-label">Your response<textarea required minLength={3} maxLength={2000} value={actionMessage} onChange={e => setActionMessage(e.target.value)} placeholder="Write at least 3 characters…"/></label>{responseMutation.isError && <small className="customer-action-error">Your response could not be saved. Please retry.</small>}<div className="module-modal-actions"><button type="button" className="module-cancel" onClick={() => setAction(null)}>Cancel</button><button type="submit" className={action.kind === "reject" ? "customer-reject" : "module-create"} disabled={responseMutation.isPending}>{responseMutation.isPending ? "Submitting…" : "Submit response"}</button></div></form></section></div>}
  </div>;
}
