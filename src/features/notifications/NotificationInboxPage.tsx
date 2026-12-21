
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Clock3, Mail, RefreshCw, Search, ShieldCheck } from "lucide-react";
import {
  acknowledgeNotification, getNotifications, markNotificationRead, type NotificationItem,
} from "./notificationApi";
import { filterNotifications, countUnreadNotifications, type NotificationFilter } from "./notificationPolicy";

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function NotificationInboxPage() {
  const client = useQueryClient();
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [search, setSearch] = useState("");
  const inbox = useQuery({ queryKey: ["notification-inbox"], queryFn: () => getNotifications(100), retry: false });
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["notification-inbox"] }),
      client.invalidateQueries({ queryKey: ["notifications-preview"] }),
    ]);
  };
  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: refresh,
  });
  const acknowledgeMutation = useMutation({\n    mutationFn: acknowledgeNotification,\n    onSuccess: refresh,\n  });\n  const rows = useMemo(() => filterNotifications(inbox.data ?? [], filter, search), [inbox.data, filter, search]);
  const unread = countUnreadNotifications(inbox.data ?? []);



  return <section className="module-workspace report-workspace">
    <div className="module-heading">
      <div><div className="module-kicker"><Bell size={13}/> NOTIFICATION CENTRE</div><h1>Notification inbox<span>.</span></h1><p>Review updates, mark them as read and explicitly acknowledge items that require confirmation.</p></div>
      <div className="module-heading-actions">
        <button className="module-refresh" onClick={() => void refresh()}><RefreshCw size={14}/> Refresh</button>
      </div>
    </div>

    <div className="report-summary-grid notification-summary">
      <article><span>All notifications</span><strong>{inbox.data?.length ?? "—"}</strong><small>Visible to your account</small></article>
      <article><span>Unread</span><strong>{inbox.isSuccess ? unread : "—"}</strong><small>Require your attention</small></article>
    </div>

    <div className="report-panel">
      <div className="report-toolbar">
        <label className="report-search"><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notifications"/></label>
        <div className="report-filter-tabs">{(["all", "unread"] as const).map((value) => <button key={value} className={filter === value ? "selected" : ""} onClick={() => setFilter(value)}>{value === "all" ? "All" : "Unread"}</button>)}</div>
      </div>
      {inbox.isLoading ? <div className="report-empty">Loading your notification inbox…</div> : inbox.isError ? <div className="report-error">Your notification inbox could not be loaded. <button onClick={() => inbox.refetch()}>Retry</button></div> : rows.length ? <div className="notification-list">
        {rows.map((item: NotificationItem) => <article className={`notification-row ${item.read ? "" : "notification-unread"}`} key={item.id}>
          <span className={`notification-severity severity-${item.severity}`}><Bell size={16}/></span>
          <div className="notification-copy"><div className="notification-title-line"><strong>{item.title}</strong><span>{item.severity}</span></div><p>{item.message}</p><small><Clock3 size={12}/> {formatDate(item.createdAt)} {item.category ? `· ${item.category}` : ""}</small></div>
          <div className="notification-actions">
            {!item.read && <button disabled={readMutation.isPending} onClick={() => readMutation.mutate(item.id)}><Mail size={13}/> Mark read</button>}\n            {!item.acknowledged && <button disabled={acknowledgeMutation.isPending} onClick={() => acknowledgeMutation.mutate(item.id)}><ShieldCheck size={13}/> Acknowledge</button>}\n            {item.acknowledged && <span className="notification-acknowledged">Acknowledged</span>}
          </div>
        </article>)}
      </div> : <div className="report-empty"><Bell size={22}/><strong>No notifications found</strong><span>There are no notifications matching this filter.</span></div>}
      {readMutation.isError && <div className="report-error">The notification could not be marked as read. Refresh the inbox and try again.</div>}\n      {acknowledgeMutation.isError && <div className="report-error">The notification could not be acknowledged. Refresh the inbox and try again.</div>}
    </div>
    <p className="report-footnote"><ShieldCheck size={14}/> Notifications are retrieved, marked as read and acknowledged through the authenticated inbox API.</p>
  </section>;
}
