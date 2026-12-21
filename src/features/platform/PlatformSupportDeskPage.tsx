import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowLeft, LifeBuoy, RefreshCw, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { platformApi } from "../../lib/platformApi";

type Ticket = {
  id: string;
  tenantId: string;
  tenantName: string;
  tenantCode: string;
  branchName: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  requesterUserId: string;
  assignedToUserId?: string | null;
  description?: string;
  requesterEmployeeId?: string | null;
  resolvedAt?: string | null;
  closedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};
type Message = { id: string; authorUserId: string; body: string; createdAt: string };
type QueueResponse = { page: number; pageSize: number; total: number; items: Ticket[] };
type DetailResponse = { ticket: Ticket; messages: Message[] };

function dateLabel(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function statusClass(status: string): string {
  return status.toLowerCase() === "resolved" || status.toLowerCase() === "closed"
    ? "attendance-status approved"
    : "attendance-status pending";
}


type AuditEvent = {
  id: string;
  actorEntraObjectId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId?: string | null;
  createdAt: string;
};
type AuditResponse = { page: number; pageSize: number; total: number; items: AuditEvent[] };

function PlatformAuditPanel() {
  const [action, setAction] = useState("");
  const audit = useQuery({
    queryKey: ["platform-audit-events", action],
    queryFn: async () => (await platformApi.get<AuditResponse>("/platform/audit/events", {
      params: { page: 1, pageSize: 30, ...(action.trim() ? { action: action.trim() } : {}) },
    })).data,
    retry: false,
    staleTime: 15_000,
  });

  return (
    <section className="investigation-panel platform-audit-panel">
      <div className="module-heading">
        <div>
          <div className="module-kicker"><Activity size={13}/> PLATFORM GOVERNANCE</div>
          <h2>Platform audit telemetry</h2>
          <p>Read-only platform administrator actions, filtered to the most recent 30 days by default.</p>
        </div>
        <button className="module-refresh" type="button" onClick={() => audit.refetch()} disabled={audit.isFetching}>
          <RefreshCw size={13}/> Refresh
        </button>
      </div>
      <label className="module-search"><Search size={14}/><input value={action} onChange={event => setAction(event.target.value)} placeholder="Filter action name"/></label>
      {audit.isLoading ? <p className="platform-loading">Loading platform audit events…</p> :
        audit.isError ? <div className="customer-action-error"><ShieldAlert size={14}/> Platform audit telemetry is unavailable. Verify platform-admin access and the dedicated database role.</div> :
        audit.data?.items.length ? (
          <>
            <div className="investigation-subject"><strong>{audit.data.total} matching events</strong><span>Audit details JSON and tenant-private audit records are not exposed by this view.</span></div>
            {audit.data.items.map(event => (
              <article className="investigation-evidence" key={event.id}>
                <strong>{event.action}</strong>
                <span>{event.resourceType} · {event.resourceId}</span>
                <small>Actor {event.actorEntraObjectId} · {dateLabel(event.createdAt)}</small>
                {event.correlationId && <small>Correlation: {event.correlationId}</small>}
              </article>
            ))}
          </>
        ) : <p className="platform-loading">No platform audit events match this filter.</p>}
    </section>
  );
}

export default function PlatformSupportDeskPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pageSize = 25;

  const queue = useQuery({
    queryKey: ["platform-support-tickets", page, status, priority, search],
    queryFn: async () => (await platformApi.get<QueueResponse>("/platform/support/tickets", {
      params: { page, pageSize, ...(status ? { status } : {}), ...(priority ? { priority } : {}), ...(search.trim() ? { search: search.trim() } : {}) },
    })).data,
    retry: false,
    staleTime: 20_000,
  });
  const detail = useQuery({
    queryKey: ["platform-support-ticket", selectedId],
    queryFn: async () => (await platformApi.get<DetailResponse>(`/platform/support/tickets/${encodeURIComponent(selectedId!)}`)).data,
    enabled: Boolean(selectedId),
    retry: false,
  });

  const ticket = detail.data?.ticket;
  const queueData = queue.data;
  const totalPages = Math.max(1, Math.ceil((queueData?.total ?? 0) / pageSize));

  if (selectedId) {
    return (
      <section className="module-workspace">
        <button className="module-refresh" onClick={() => setSelectedId(null)}>
          <ArrowLeft size={14} /> Back to platform support queue
        </button>
        {detail.isLoading ? <div className="module-skeleton"><i /><i /><i /></div> : detail.isError || !detail.data || !ticket ? (
          <div className="module-empty">
            <h2>Ticket details unavailable</h2>
            <p>The platform support API did not return this ticket.</p>
            <button className="module-refresh" onClick={() => detail.refetch()}>Retry</button>
          </div>
        ) : (
          <>
            <div className="module-heading">
              <div>
                <div className="module-kicker"><LifeBuoy size={13} /> PLATFORM SUPPORT · {ticket.tenantCode}</div>
                <h1>{ticket.subject}<span>.</span></h1>
                <p>{ticket.tenantName} · {ticket.branchName} · {ticket.category}</p>
              </div>
              <span className={statusClass(ticket.status)}>{ticket.status}</span>
            </div>
            <div className="investigation-detail-grid">
              <div className="investigation-panel">
                <h2>Customer conversation</h2>
                <p>{ticket.description}</p>
                {detail.data.messages.length === 0 ? <div className="module-empty">No public conversation messages.</div> : detail.data.messages.map((message) => (
                  <article className="investigation-evidence" key={message.id}>
                    <strong>{message.authorUserId}</strong>
                    <span>{message.body}</span>
                    <small>{dateLabel(message.createdAt)}</small>
                  </article>
                ))}
                <p className="hr-policy-note">Tenant-internal messages are excluded from this platform view.</p>
              </div>
              <aside className="investigation-panel">
                <h2>Ticket information</h2>
                <div className="investigation-subject">
                  <strong>{ticket.tenantName}</strong>
                  <span>Tenant code: {ticket.tenantCode}</span>
                  <span>Branch: {ticket.branchName}</span>
                  <span>Priority: {ticket.priority}</span>
                  <span>Requester ID: {ticket.requesterUserId}</span>
                  <span>Assigned user ID: {ticket.assignedToUserId || "Unassigned"}</span>
                  <span>Created: {dateLabel(ticket.createdAt)}</span>
                  <span>Last updated: {dateLabel(ticket.updatedAt)}</span>
                  {ticket.resolvedAt && <span>Resolved: {dateLabel(ticket.resolvedAt)}</span>}
                  {ticket.closedAt && <span>Closed: {dateLabel(ticket.closedAt)}</span>}
                </div>
                <p className="hr-policy-note">This platform workspace is read-only. Ticket assignment, replies and status transitions remain in the tenant support workflow.</p>
              </aside>
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-kicker"><ShieldCheck size={13} /> GLOBAL SUPPORT OPERATIONS</div>
          <h1>Platform support desk<span>.</span></h1>
          <p>Review support requests across tenant workspaces. This view does not modify tenant tickets.</p>
        </div>
        <button className="module-refresh" onClick={() => queue.refetch()} disabled={queue.isFetching}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>
      <div className="module-toolbar">
        <label className="module-search"><Search size={14} /><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search ticket subject or category" /></label>
        <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option value="Open">Open</option>
          <option value="InProgress">In progress</option>
          <option value="Resolved">Resolved</option>
          <option value="Closed">Closed</option>
          <option value="Reopened">Reopened</option>
        </select>
        <select value={priority} onChange={(event) => { setPriority(event.target.value); setPage(1); }}>
          <option value="">All priorities</option>
          <option value="Urgent">Urgent</option>
          <option value="High">High</option>
          <option value="Normal">Normal</option>
          <option value="Low">Low</option>
        </select>
      </div>
      {queue.isLoading ? <div className="module-skeleton"><i /><i /><i /></div> : queue.isError || !queueData ? (
        <div className="module-empty">
          <h2>Platform support queue unavailable</h2>
          <p>Check Entra platform administrator access, backend deployment and migration 023. No sample tickets are displayed.</p>
          <button className="module-refresh" onClick={() => queue.refetch()}>Retry</button>
        </div>
      ) : queueData.items.length === 0 ? (
        <div className="module-empty"><LifeBuoy size={22} /><h2>No matching support tickets</h2><p>Tickets appear here when tenant support requests are created.</p></div>
      ) : (
        <>
          <div className="investigation-queue">
            {queueData.items.map((item) => (
              <button className="investigation-case-row" key={item.id} onClick={() => setSelectedId(item.id)}>
                <div className="investigation-case-icon"><LifeBuoy size={17} /></div>
                <div>
                  <strong>{item.subject}</strong>
                  <span>{item.tenantName} ({item.tenantCode}) · {item.branchName}</span>
                  <small>{item.category} · {item.priority} · Updated {dateLabel(item.updatedAt)}</small>
                </div>
                <span className={statusClass(item.status)}>{item.status}</span>
              </button>
            ))}
          </div>
          <div className="module-toolbar">
            <span>Showing {queueData.items.length} of {queueData.total} tickets · Page {page} of {totalPages}</span>
            <div>
              <button className="module-refresh" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
              <button className="module-refresh" disabled={page >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next</button>
            </div>
          </div>
        </>
      )}
      <PlatformAuditPanel />
      <p className="hr-policy-note">Platform support access is enforced by the backend platform-admin policy and the dedicated read-only PostgreSQL role.</p>
    </section>
  );
}
