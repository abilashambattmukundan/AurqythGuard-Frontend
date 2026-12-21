
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Ticket,
  UserRound,
  ArrowLeft,
} from "lucide-react";
import { api } from "../../lib/api";

type Row = Record<string, unknown>;

type TicketDetailResponse = {
  ticket?: Row;
  messages?: Row[];
  investigations?: Row[];
};

function rowsOf(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[];

  if (data && typeof data === "object") {
    const source = data as {
      items?: unknown;
      data?: unknown;
      results?: unknown;
    };

    for (const key of ["items", "data", "results"] as const) {
      if (Array.isArray(source[key])) return source[key] as Row[];
    }
  }

  return [];
}

function value(row: Row | undefined, ...keys: string[]): string {
  if (!row) return "—";

  for (const key of keys) {
    const item = row[key];

    if (item !== undefined && item !== null && item !== "") {
      return String(item);
    }
  }

  return "—";
}

function normalizedStatus(status: string): string {
  return status.toLowerCase().replace(/[\s_]+/g, "");
}

function statusAction(status: string): string | null {
  switch (normalizedStatus(status)) {
    case "open":
      return "start";
    case "inprogress":
      return "resolve";
    case "resolved":
      return "close";
    case "closed":
      return "reopen";
    default:
      return null;
  }
}

export default function SupportDeskPage() {
  const client = useQueryClient();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [assignment, setAssignment] = useState("");
  const [notice, setNotice] = useState("");
  const [investigationOpen, setInvestigationOpen] = useState(false);
  const [investigationTitle, setInvestigationTitle] = useState("");
  const [investigationSummary, setInvestigationSummary] = useState("");

  const queue = useQuery({
    queryKey: ["support-tickets"],
    queryFn: async () => {
      const response = await api.get("/support/tickets");
      return rowsOf(response.data);
    },
  });

  const detail = useQuery<TicketDetailResponse>({
    queryKey: ["support-ticket", selectedId],
    enabled: Boolean(selectedId),
    queryFn: async () => {
      const response = await api.get(
        `/support/tickets/${encodeURIComponent(selectedId!)}`
      );
      return response.data as TicketDetailResponse;
    },
  });

  const ticket = detail.data?.ticket;
  const messages = rowsOf(detail.data?.messages);

  const filtered = useMemo(() => {
    return (queue.data ?? []).filter((item) => {
      const ticketStatus = value(item, "status", "state");
      const matchesStatus =
        status === "all" ||
        normalizedStatus(ticketStatus) === normalizedStatus(status);

      const haystack = [
        value(item, "id"),
        value(item, "subject"),
        value(item, "requesterName"),
        value(item, "category"),
      ]
        .join(" ")
        .toLowerCase();

      return matchesStatus && haystack.includes(search.toLowerCase());
    });
  }, [queue.data, search, status]);

  const action = useMutation({
    mutationFn: async (input: {
      kind: "message" | "assign" | "state";
      body: Row;
    }) => {
      if (!selectedId) {
        throw new Error("Select a ticket first.");
      }

      const ticketId = encodeURIComponent(selectedId);

      if (input.kind === "message") {
        return api.post(
          `/support/tickets/${ticketId}/messages`,
          input.body
        );
      }

      if (input.kind === "assign") {
        return api.patch(
          `/support/tickets/${ticketId}/assignment`,
          input.body
        );
      }

      return api.patch(
        `/support/tickets/${ticketId}/state`,
        input.body
      );
    },

    onSuccess: async () => {
      setMessage("");
      setNotice("Ticket update saved successfully.");

      await Promise.all([
        client.invalidateQueries({
          queryKey: ["support-tickets"],
        }),
        client.invalidateQueries({
          queryKey: ["support-ticket", selectedId],
        }),
      ]);
    },
  });

  const investigation = useMutation({
    mutationFn: async () => {
      if (!selectedId) throw new Error("Select a ticket first.");
      return api.post(`/support/tickets/${encodeURIComponent(selectedId)}/investigations`, {
        title: investigationTitle.trim(), summary: investigationSummary.trim(),
      });
    },
    onSuccess: async () => {
      setInvestigationOpen(false); setInvestigationTitle(""); setInvestigationSummary("");
      setNotice("Investigation opened and linked to this support ticket.");
      await client.invalidateQueries({ queryKey: ["investigation-cases"] });
      await client.invalidateQueries({ queryKey: ["support-ticket", selectedId] });
    },
  });

  const currentStatus = value(ticket, "status", "state");
  const nextAction = statusAction(currentStatus);

  if (selectedId) {
    return (
      <section className="module-workspace">
        <button
          className="module-refresh"
          onClick={() => {
            setSelectedId(null);
            setNotice("");
            setAssignment("");
          }}
        >
          <ArrowLeft size={14} />
          Back to support queue
        </button>

        {detail.isLoading ? (
          <div className="module-skeleton">
            <i />
            <i />
            <i />
          </div>
        ) : detail.isError || !ticket ? (
          <div className="module-empty">
            <h2>Ticket details unavailable</h2>
            <p>Unable to retrieve this ticket from the support API.</p>
            <button
              className="module-refresh"
              onClick={() => detail.refetch()}
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <div className="module-heading">
              <div>
                <div className="module-kicker">
                  <Ticket size={13} /> SUPPORT DESK
                </div>
                <h1>
                  {value(ticket, "id")}
                  <span>.</span>
                </h1>
                <p>{value(ticket, "subject")}</p>
              </div>
              <span className="attendance-status pending">
                {currentStatus}
              </span>
            </div>

            <div className="investigation-detail-grid">
              <div className="investigation-panel">
                <h2>
                  <MessageSquare size={15} /> Conversation
                </h2>

                <p>{value(ticket, "description")}</p>

                {messages.length === 0 ? (
                  <div className="module-empty">
                    No messages have been added yet.
                  </div>
                ) : (
                  messages.map((item, index) => (
                    <article
                      className="investigation-evidence"
                      key={String(item.id ?? index)}
                    >
                      <strong>
                        {value(item, "authorName", "authorUserId")}
                      </strong>
                      <span>{value(item, "body")}</span>
                      <small>
                        {value(item, "createdAt")}
                        {item.isInternal === true
                          ? " · Internal"
                          : ""}
                      </small>
                    </article>
                  ))
                )}

                <form
                  className="investigation-note-form"
                  onSubmit={(event) => {
                    event.preventDefault();

                    if (!message.trim()) return;

                    action.mutate({
                      kind: "message",
                      body: {
                        body: message.trim(),
                        isInternal: false,
                      },
                    });
                  }}
                >
                  <label>
                    Add response
                    <textarea
                      required
                      value={message}
                      onChange={(event) =>
                        setMessage(event.target.value)
                      }
                      placeholder="Write a clear, professional response..."
                    />
                  </label>

                  <button
                    className="module-create"
                    disabled={action.isPending || !message.trim()}
                  >
                    Send response
                  </button>
                </form>
              </div>

              <aside className="investigation-panel">
                <h2>
                  <UserRound size={15} /> Request details
                </h2>

                <div className="investigation-subject">
                  <strong>
                    {value(ticket, "requesterName", "requesterUserId")}
                  </strong>
                  <span>
                    {value(ticket, "category")} ·{" "}
                    {value(ticket, "priority")}
                  </span>
                  <span>
                    Assigned user:{" "}
                    {value(ticket, "assignedToUserId")}
                  </span>
                </div>

                <label>
                  Assign to user ID
                  <input
                    value={assignment}
                    onChange={(event) =>
                      setAssignment(event.target.value)
                    }
                    placeholder="Enter support agent user ID"
                  />
                </label>

                <button
                  className="module-create"
                  disabled={action.isPending || !assignment.trim()}
                  onClick={() =>
                    action.mutate({
                      kind: "assign",
                      body: {
                        userId: assignment.trim(),
                      },
                    })
                  }
                >
                  Assign ticket
                </button>

                <button className="module-create" disabled={investigation.isPending} onClick={() => setInvestigationOpen(value => !value)}>Open linked investigation</button>
                {investigationOpen && <form className="investigation-note-form" onSubmit={event => { event.preventDefault(); investigation.mutate(); }}>
                  <label>Investigation title<input required maxLength={180} value={investigationTitle} onChange={event => setInvestigationTitle(event.target.value)} /></label>
                  <label>Investigation summary<textarea required maxLength={5000} value={investigationSummary} onChange={event => setInvestigationSummary(event.target.value)} /></label>
                  <button className="module-create" disabled={investigation.isPending || !investigationTitle.trim() || !investigationSummary.trim()}>Create investigation</button>
                  {investigation.isError && <p className="customer-action-error">Investigation could not be created. Verify your permissions and retry.</p>}
                </form>}

                <div className="investigation-subject">
                  <strong>Ticket workflow</strong>
                  <span>
                    Available actions depend on the current ticket state.
                  </span>
                </div>

                {nextAction && (
                  <button
                    className="module-create"
                    disabled={action.isPending}
                    onClick={() =>
                      action.mutate({
                        kind: "state",
                        body: {
                          action: nextAction,
                        },
                      })
                    }
                  >
                    {nextAction === "start"
                      ? "Start working"
                      : nextAction === "resolve"
                        ? "Resolve ticket"
                        : nextAction === "close"
                          ? "Close ticket"
                          : "Reopen ticket"}
                  </button>
                )}

                {action.isPending && (
                  <p className="hr-policy-note">
                    Saving ticket update...
                  </p>
                )}

                <p className="hr-policy-note">
                  Ticket transitions and assignment permissions are
                  validated by the backend.
                </p>
              </aside>
            </div>
          </>
        )}

        {notice && (
          <div className="customer-action-success">{notice}</div>
        )}

        {action.isError && (
          <div className="customer-action-error">
            The ticket update failed. Check permissions, the ticket state
            and the support service.
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-kicker">
            <ShieldCheck size={13} /> EMPLOYEE SUPPORT OPERATIONS
          </div>
          <h1>
            Support desk<span>.</span>
          </h1>
          <p>
            Manage employee requests, assignments, responses and
            resolution states.
          </p>
        </div>

        <button
          className="module-refresh"
          onClick={() => queue.refetch()}
          disabled={queue.isFetching}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      <div className="module-toolbar">
        <label className="module-search">
          <Search size={14} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search ticket, subject or requester"
          />
        </label>

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="open">Open</option>
          <option value="in-progress">In progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
          <option value="reopened">Reopened</option>
        </select>
      </div>

      {queue.isLoading ? (
        <div className="module-skeleton">
          <i />
          <i />
          <i />
        </div>
      ) : queue.isError ? (
        <div className="module-empty">
          <h2>Support queue unavailable</h2>
          <p>
            The support API could not be reached. No sample tickets are
            displayed.
          </p>
          <button
            className="module-refresh"
            onClick={() => queue.refetch()}
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="module-empty">
          <Ticket size={22} />
          <h2>No matching tickets</h2>
          <p>
            Tickets will appear here when employees submit requests.
          </p>
        </div>
      ) : (
        <div className="investigation-queue">
          {filtered.map((item, index) => (
            <button
              className="investigation-case-row"
              key={String(item.id ?? index)}
              onClick={() => {
                setSelectedId(String(item.id));
                setNotice("");
                setAssignment("");
              }}
            >
              <div className="investigation-case-icon">
                <Ticket size={17} />
              </div>

              <div>
                <strong>{value(item, "id")}</strong>
                <span>{value(item, "subject")}</span>
                <small>
                  {value(item, "requesterUserId")} ·{" "}
                  {value(item, "updatedAt", "createdAt")}
                </small>
              </div>

              <span className="attendance-status pending">
                {value(item, "status")}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
