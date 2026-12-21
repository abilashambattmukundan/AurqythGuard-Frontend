
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Clock3, Mail, RefreshCw, Search, ShieldCheck } from "lucide-react";
import {
  acknowledgeNotification, getNotifications, getNotificationPreferences, markNotificationRead,
  updateNotificationPreferences, type NotificationItem, type NotificationPreferences,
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
  const preferences = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: getNotificationPreferences,
    retry: false,
  });
  const preferenceMutation = useMutation({
    mutationFn: (next: NotificationPreferences) => updateNotificationPreferences(next),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });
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
  const acknowledgeMutation = useMutation({
    mutationFn: acknowledgeNotification,
    onSuccess: refresh,
  });
  const rows = useMemo(() => filterNotifications(inbox.data ?? [], filter, search), [inbox.data, filter, search]);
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
            {!item.read && <button disabled={readMutation.isPending} onClick={() => readMutation.mutate(item.id)}><Mail size={13}/> Mark read</button>}
            {!item.acknowledged && <button disabled={acknowledgeMutation.isPending} onClick={() => acknowledgeMutation.mutate(item.id)}><ShieldCheck size={13}/> Acknowledge</button>}
            {item.acknowledged && <span className="notification-acknowledged">Acknowledged</span>}
          </div>
        </article>)}
      </div> : <div className="report-empty"><Bell size={22}/><strong>No notifications found</strong><span>There are no notifications matching this filter.</span></div>}
      {readMutation.isError && <div className="report-error">The notification could not be marked as read. Refresh the inbox and try again.</div>}
      {acknowledgeMutation.isError && <div className="report-error">The notification could not be acknowledged. Refresh the inbox and try again.</div>}
    </div>
    <section className="report-panel" aria-labelledby="notification-preferences-title">
      <div className="hr-panel-heading">
        <div>
          <h2 id="notification-preferences-title">Delivery preferences</h2>
          <p>Choose the channels and notification categories enabled for your account.</p>
        </div>
      </div>
      {preferences.isLoading ? <div className="report-empty">Loading delivery preferences…</div> : preferences.isError || !preferences.data ? (
        <div className="report-error">Delivery preferences could not be loaded. <button onClick={() => preferences.refetch()}>Retry</button></div>
      ) : (
        <div className="notification-preferences">
          <div className="notification-preference-channels">
            {([
              ["emailEnabled", "Email"],
              ["pushEnabled", "Push"],
              ["inAppEnabled", "In-app"],
            ] as const).map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={preferences.data[key]}
                  disabled={preferenceMutation.isPending}
                  onChange={(event) => preferenceMutation.mutate({
                    ...preferences.data!,
                    [key]: event.target.checked,
                  })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <h3>Categories</h3>
          <div className="notification-preference-categories">
            {Object.entries(preferences.data.categories).map(([category, enabled]) => (
              <label key={category}>
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={preferenceMutation.isPending}
                  onChange={(event) => preferenceMutation.mutate({
                    ...preferences.data!,
                    categories: { ...preferences.data!.categories, [category]: event.target.checked },
                  })}
                />
                <span>{category.charAt(0).toUpperCase() + category.slice(1)}</span>
              </label>
            ))}
          </div>
          {preferenceMutation.isError && <div className="report-error">Your preference change could not be saved. Refresh and try again.</div>}
          {preferenceMutation.isSuccess && <p className="report-footnote">Preferences saved.</p>}
        </div>
      )}
    </section>
    <p className="report-footnote"><ShieldCheck size={14}/> Notifications are retrieved, marked as read and acknowledged through the authenticated inbox API.</p>
  </section>;
}
