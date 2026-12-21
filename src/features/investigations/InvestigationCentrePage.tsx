import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Download, FileSearch, MessageSquare, RefreshCw, ShieldCheck, Ticket, Upload } from "lucide-react";
import { api } from "../../lib/api";
import InvestigationLifecyclePanel from "./InvestigationLifecyclePanel";

type Row = Record<string, unknown>;
type InvestigationDetail = {
  investigation?: Row;
  entries?: Row[];
  outstandingWork?: { employeeExplanations: number; customerConfirmations: number; appeals: number; total: number };
};

function rowsOf(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[];
  if (data && typeof data === "object") {
    const value = data as { items?: unknown; data?: unknown };
    if (Array.isArray(value.items)) return value.items as Row[];
    if (Array.isArray(value.data)) return value.data as Row[];
  }
  return [];
}
function value(row: Row | undefined, ...keys: string[]): string {
  if (!row) return "—";
  for (const key of keys) {
    const item = row[key];
    if (item !== undefined && item !== null && item !== "") return String(item);
  }
  return "—";
}
function dateLabel(value: string): string {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? date.toLocaleString() : "—";
}
function nextAction(status: string): string | null {
  return status.toLowerCase() === "open" ? "start" : null;
}

export default function InvestigationCentrePage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [entryType, setEntryType] = useState<"Note" | "Finding">("Note");
  const [entryBody, setEntryBody] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceDescription, setEvidenceDescription] = useState("");
  const [notice, setNotice] = useState("");
  const [closureDisposition, setClosureDisposition] = useState("Resolved");
  const [closureRationale, setClosureRationale] = useState("");
  const [reopenRationale, setReopenRationale] = useState("");
  const client = useQueryClient();

  const queue = useQuery({
    queryKey: ["investigation-cases"],
    queryFn: async () => rowsOf((await api.get("/support/investigations", { params: { page: 1, pageSize: 100 } })).data),
  });
  const detail = useQuery({
    queryKey: ["investigation-case", selected],
    queryFn: async () => (await api.get<InvestigationDetail>(`/support/investigations/${encodeURIComponent(selected!)}`)).data,
    enabled: Boolean(selected),
  });
  const investigation = detail.data?.investigation;
  const entries = detail.data?.entries ?? [];

  const refresh = async () => Promise.all([
    client.invalidateQueries({ queryKey: ["investigation-cases"] }),
    client.invalidateQueries({ queryKey: ["investigation-case", selected] }),
  ]);
  const addEntry = useMutation({
    mutationFn: async () => {
      if (!selected || !entryBody.trim()) throw new Error("Enter an investigation entry.");
      return api.post(`/support/investigations/${encodeURIComponent(selected)}/entries`, {
        entryType, body: entryBody.trim(),
      });
    },
    onSuccess: async () => {
      setEntryBody("");
      setNotice(`${entryType} saved to the investigation record.`);
      await refresh();
    },
  });
  const uploadEvidence = useMutation({
    mutationFn: async () => {
      if (!selected || !evidenceFile) throw new Error("Select a PDF, PNG or JPEG evidence file.");
      const form = new FormData();
      form.append("file", evidenceFile);
      if (evidenceDescription.trim()) form.append("description", evidenceDescription.trim());
      return api.post(`/support/investigations/${encodeURIComponent(selected)}/evidence`, form);
    },
    onSuccess: async () => {
      setEvidenceFile(null);
      setEvidenceDescription("");
      setNotice("Evidence uploaded and attached to the investigation.");
      await refresh();
    },
  });
  const downloadEvidence = useMutation({
    mutationFn: async (entryId: string) => ({
      entryId,
      response: await api.get(`/support/investigations/${encodeURIComponent(selected!)}/evidence/${encodeURIComponent(entryId)}`, { responseType: "blob" }),
    }),
    onSuccess: ({ entryId, response }) => {
      const disposition = response.headers?.["content-disposition"] as string | undefined;
      const match = disposition?.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i);
      const fileName = match?.[1] ? decodeURIComponent(match[1].replace(/^"|"$/g, "")) : `investigation-evidence-${entryId}`;
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });
  const transition = useMutation({
    mutationFn: async (action: string) => {
      if (!selected || action !== "start") throw new Error("Only the start action is available through this transition.");
      return api.patch(`/support/investigations/${encodeURIComponent(selected)}/state`, { action });
    },
    onSuccess: async () => {
      setNotice("Investigation started.");
      await refresh();
    },
  });
  const closeCase = useMutation({
    mutationFn: async () => {
      if (!selected || !closureDisposition.trim() || !closureRationale.trim()) throw new Error("Closure disposition and rationale are required.");
      return api.patch(`/support/investigations/${encodeURIComponent(selected)}/close`, {
        disposition: closureDisposition.trim(), rationale: closureRationale.trim(),
      });
    },
    onSuccess: async () => {
      setClosureRationale("");
      setNotice("Investigation closed with a recorded disposition and rationale.");
      await refresh();
    },
  });
  const reopenCase = useMutation({
    mutationFn: async () => {
      if (!selected || !reopenRationale.trim()) throw new Error("A reopening rationale is required.");
      return api.patch(`/support/investigations/${encodeURIComponent(selected)}/reopen`, { rationale: reopenRationale.trim() });
    },
    onSuccess: async () => {
      setReopenRationale("");
      setNotice("Investigation reopened with a recorded rationale.");
      await refresh();
    },
  });

  const cases = queue.data ?? [];
  const filtered = useMemo(() => cases.filter(item => {
    const status = value(item, "status").toLowerCase();
    const statusMatches = statusFilter === "all" || status === statusFilter;
    const haystack = [value(item, "title"), value(item, "summary"), value(item, "ticketId"), value(item, "id")].join(" ").toLowerCase();
    return statusMatches && haystack.includes(search.toLowerCase());
  }), [cases, search, statusFilter]);

  if (selected) {
    const status = value(investigation, "status");
    const action = nextAction(status);
    return (
      <section className="module-workspace">
        <button className="module-refresh" onClick={() => { setSelected(null); setNotice(""); }}>
          <ArrowLeft size={14} /> Back to investigation queue
        </button>
        {detail.isLoading ? <div className="module-skeleton"><i /><i /><i /></div> : detail.isError || !investigation ? (
          <div className="module-empty">
            <h2>Investigation details unavailable</h2>
            <p>The support investigation API did not return this record.</p>
            <button className="module-refresh" onClick={() => detail.refetch()}>Retry</button>
          </div>
        ) : (
          <>
            <div className="module-heading">
              <div>
                <div className="module-kicker"><ShieldCheck size={13} /> TICKET-LINKED INVESTIGATION</div>
                <h1>{value(investigation, "title")}<span>.</span></h1>
                <p>{value(investigation, "summary")}</p>
              </div>
              <span className="attendance-status pending">{status}</span>
            </div>
            <div className="investigation-detail-grid">
              <div className="investigation-panel">
                <h2><FileSearch size={15} /> Investigation record</h2>
                <div className="investigation-subject">
                  <span>Linked ticket: {value(investigation, "ticketId")}</span>
                  <span>Branch: {value(investigation, "branchId")}</span>
                  <span>Opened by: {value(investigation, "openedByUserId")}</span>
                  <span>Created: {dateLabel(value(investigation, "createdAt"))}</span>
                  <span>Updated: {dateLabel(value(investigation, "updatedAt"))}</span>
                </div>
                <h2><MessageSquare size={15} /> Audit entries</h2>
                {entries.length === 0 ? <p className="platform-loading">No notes or findings have been recorded.</p> : entries.map((entry, index) => (
                  <article className="investigation-evidence" key={String(entry.id ?? index)}>
                    <strong>{value(entry, "entryType")}</strong>
                    <span>{value(entry, "body")}</span>
                    <small>{value(entry, "authorUserId")} · {dateLabel(value(entry, "createdAt"))}</small>
                    {value(entry, "entryType").toLowerCase() === "evidence" && entry.evidenceReference ? <button type="button" className="module-refresh" disabled={downloadEvidence.isPending} onClick={() => downloadEvidence.mutate(String(entry.id))}><Download size={13} /> Download evidence file</button> : null}
                  </article>
                ))}
              </div>
              <aside className="investigation-panel">
                <h2>Investigation actions</h2>
                {action === "start" && <button className="module-create" disabled={transition.isPending} onClick={() => transition.mutate("start")}>Start investigation</button>}
                {status.toLowerCase() !== "closed" && <form className="investigation-note-form" onSubmit={event => { event.preventDefault(); closeCase.mutate(); }}>
                  <label>Closure disposition
                    <select value={closureDisposition} onChange={event => setClosureDisposition(event.target.value)}>
                      <option value="Resolved">Resolved</option><option value="Unsubstantiated">Unsubstantiated</option><option value="Policy action required">Policy action required</option><option value="Referred">Referred</option><option value="Other">Other</option>
                    </select>
                  </label>
                  <label>Mandatory closure rationale
                    <textarea required maxLength={2000} value={closureRationale} onChange={event => setClosureRationale(event.target.value)} placeholder="Explain the evidence reviewed and why this disposition is appropriate…" />
                  </label>
                  <p className="hr-policy-note">Closure is blocked until pending employee explanations, customer confirmations and appeals are resolved or cancelled.</p>
                  <button className="module-create" disabled={closeCase.isPending || !closureRationale.trim() || (detail.data?.outstandingWork?.total ?? 0) > 0}>Close investigation</button>
                </form>}
                {status.toLowerCase() === "closed" && <form className="investigation-note-form" onSubmit={event => { event.preventDefault(); reopenCase.mutate(); }}>
                  <label>Mandatory reopening rationale
                    <textarea required maxLength={2000} value={reopenRationale} onChange={event => setReopenRationale(event.target.value)} placeholder="Explain the new evidence, correction or review need…" />
                  </label>
                  <button className="module-create" disabled={reopenCase.isPending || !reopenRationale.trim()}>Reopen investigation</button>
                </form>}
                <div className="investigation-subject">
                  <strong>Outstanding work · {detail.data?.outstandingWork?.total ?? 0} open items</strong>
                  <span>Employee explanations: {detail.data?.outstandingWork?.employeeExplanations ?? 0}</span>
                  <span>Customer confirmations: {detail.data?.outstandingWork?.customerConfirmations ?? 0}</span>
                  <span>Submitted appeals: {detail.data?.outstandingWork?.appeals ?? 0}</span>
                  <span>Disposition: {value(investigation, "closureDisposition")}</span>
                  <span>Closure rationale: {value(investigation, "closureRationale")}</span>
                  <span>Reopening rationale: {value(investigation, "reopenRationale")}</span>
                </div>
                <form className="investigation-note-form" onSubmit={event => { event.preventDefault(); addEntry.mutate(); }}>
                  <label>Entry type
                    <select value={entryType} onChange={event => setEntryType(event.target.value as "Note" | "Finding")}>
                      <option value="Note">Investigation note</option>
                      <option value="Finding">Finding</option>
                    </select>
                  </label>
                  <label>Record details
                    <textarea required maxLength={5000} value={entryBody} onChange={event => setEntryBody(event.target.value)} placeholder="Record factual observations and supporting rationale…" />
                  </label>
                  <button className="module-create" disabled={addEntry.isPending || !entryBody.trim()}>Save entry</button>
                </form>
                <form className="investigation-note-form" onSubmit={event => { event.preventDefault(); uploadEvidence.mutate(); }}>
                  <label>Attach evidence file
                    <input type="file" accept="application/pdf,image/png,image/jpeg" onChange={event => setEvidenceFile(event.target.files?.[0] ?? null)} />
                  </label>
                  <label>Evidence description (optional)
                    <textarea maxLength={5000} value={evidenceDescription} onChange={event => setEvidenceDescription(event.target.value)} placeholder="Describe what this evidence demonstrates…" />
                  </label>
                  <button className="module-create" disabled={uploadEvidence.isPending || !evidenceFile}><Upload size={14} /> {uploadEvidence.isPending ? "Uploading…" : "Upload evidence"}</button>
                </form>
                <p className="hr-policy-note">Evidence files are limited to PDF, PNG and JPEG, validated by file signature, limited to 25 MB and accessible only to authorized investigation users in the same tenant and branch.</p>
                {uploadEvidence.isError && <div className="customer-action-error">Evidence upload failed. Check file type, size and investigation access.</div>}
                {downloadEvidence.isError && <div className="customer-action-error">Evidence download failed. Check investigation access and file availability.</div>}
                {notice && <div className="customer-action-success">{notice}</div>}
                {addEntry.isError || transition.isError || closeCase.isError || reopenCase.isError ? <div className="customer-action-error">The server rejected the investigation update: {String((closeCase.error as Error | null)?.message ?? (reopenCase.error as Error | null)?.message ?? "Check permissions, outstanding work and the current state, then retry.")}</div> : null}
              </aside>
            </div>
            <InvestigationLifecyclePanel investigationId={selected} />
          </>
        )}
      </section>
    );
  }

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-kicker"><ShieldCheck size={13} /> SUPPORT INVESTIGATION WORKFLOW</div>
          <h1>Investigation register<span>.</span></h1>
          <p>Review ticket-linked investigations, record findings and manage their supported lifecycle.</p>
        </div>
        <button className="module-refresh" onClick={() => queue.refetch()} disabled={queue.isFetching}><RefreshCw size={14} /> Refresh</button>
      </div>
      <div className="module-toolbar">
        <label className="module-search"><Ticket size={14} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search title, summary or ticket ID" /></label>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="all">All statuses</option><option value="open">Open</option><option value="inprogress">In progress</option><option value="closed">Closed</option>
        </select>
      </div>
      {queue.isLoading ? <div className="module-skeleton"><i /><i /><i /></div> : queue.isError ? (
        <div className="module-empty"><h2>Investigation queue unavailable</h2><p>Check support investigation permissions and backend deployment.</p><button className="module-refresh" onClick={() => queue.refetch()}>Retry</button></div>
      ) : filtered.length === 0 ? (
        <div className="module-empty"><ShieldCheck size={22} /><h2>{cases.length ? "No matching investigations" : "No investigations yet"}</h2><p>Open an investigation from a support ticket to create a linked investigation record.</p></div>
      ) : (
        <div className="investigation-queue">
          {filtered.map((item, index) => <button className="investigation-case-row" key={String(item.id ?? index)} onClick={() => { setSelected(String(item.id)); setNotice(""); }}>
            <div className="investigation-case-icon"><AlertTriangle size={17} /></div>
            <div><strong>{value(item, "title")}</strong><span>{value(item, "summary")}</span><small>Ticket {value(item, "ticketId")} · {dateLabel(value(item, "updatedAt"))}</small></div>
            <span className="attendance-status pending">{value(item, "status")}</span>
          </button>)}
        </div>
      )}
    </section>
  );
}
