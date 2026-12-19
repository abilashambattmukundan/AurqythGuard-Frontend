
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Clock3, Mail, RefreshCw, Search, Settings2, ShieldCheck } from "lucide-react";
import {
  acknowledgeNotification, getNotificationPreferences, getNotifications, markNotificationRead,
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
  const [showPreferences, setShowPreferences] = useState(false);
  const [feedback, setFeedback] = useState("");
  const inbox = useQuery({ queryKey: ["notification-inbox"], queryFn: () => getNotifications(100), retry: false });
  const preferences = useQuery({ queryKey: ["notification-preferences"], queryFn: getNotificationPreferences, enabled: showPreferences, retry: false });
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
  const preferenceMutation = useMutation({
    mutationFn: (value: NotificationPreferences) => updateNotificationPreferences(value),
    onSuccess: async () => {
      setFeedback("Notification preferences saved.");
      await client.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });
  const rows = useMemo(() => filterNotifications(inbox.data ?? [], filter, search), [inbox.data, filter, search]);
  const unread = countUnreadNotifications(inbox.data ?? []);

  const changePreference = (key: "emailEnabled" | "pushEnabled" | "inAppEnabled", checked: boolean) => {
    if (preferences.data) preferenceMutation.mutate({ ...preferences.data, [key]: checked });
  };

  return <section className="module-workspace report-workspace">
    <div className="module-heading">
      <div><div className="module-kicker"><Bell size={13}/> NOTIFICATION CENTRE</div><h1>Notification inbox<span>.</span></h1><p>Review updates, acknowledge required notices and manage delivery preferences.</p></div>
      <div className="module-heading-actions">
        <button className="module-refresh" onClick={() => setShowPreferences((value) => !value)}><Settings2 size={14}/> Preferences</button>
        <button className="module-refresh" onClick={() => void refresh()}><RefreshCw size={14}/> Refresh</button>
      </div>
    </div>

    <div className="report-summary-grid notification-summary">
      <article><span>All notifications</span><strong>{inbox.data?.length ?? "—"}</strong><small>Visible to your account</small></article>
      <article><span>Unread</span><strong>{inbox.isSuccess ? unread : "—"}</strong><small>Require your attention</small></article>
      <article><span>Unacknowledged</span><strong>{inbox.data?.filter((item) => !item.acknowledged).length ?? "—"}</strong><small>Awaiting acknowledgement</small></article>
    </div>

    {showPreferences && <div className="report-panel notification-preferences">
      <div className="report-panel-heading"><div><h2>Delivery preferences</h2><p>Changes are saved to your authenticated account.</p></div><Settings2 size={17}/></div>
      {preferences.isLoading ? <div className="report-empty">Loading preferences…</div> : preferences.isError ? <div className="report-error">Notification preferences are unavailable. <button onClick={() => preferences.refetch()}>Retry</button></div> : preferences.data ? <div className="notification-preference-options">
        {([
          ["inAppEnabled", "In-app notifications", "Show alerts in your workspace."],
          ["emailEnabled", "Email notifications", "Receive eligible alerts by email."],
          ["pushEnabled", "Push notifications", "Receive push alerts on registered devices."],
        ] as const).map(([key, label, description]) => <label key={key}><span><strong>{label}</strong><small>{description}</small></span><input type="checkbox" checked={preferences.data[key]} disabled={preferenceMutation.isPending} onChange={(event) => changePreference(key, event.target.checked)}/></label>)}
        {preferenceMutation.isError && <div className="report-error">Could not save preferences. Please retry.</div>}
        {feedback && <div className="report-success">{feedback}</div>}
      </div> : null}
    </div>}

    <div className="report-panel">
      <div className="report-toolbar">
        <label className="report-search"><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notifications"/></label>
        <div className="report-filter-tabs">{(["all", "unread", "unacknowledged"] as const).map((value) => <button key={value} className={filter === value ? "selected" : ""} onClick={() => setFilter(value)}>{value === "all" ? "All" : value === "unread" ? "Unread" : "Needs acknowledgement"}</button>)}</div>
      </div>
      {inbox.isLoading ? <div className="report-empty">Loading your notification inbox…</div> : inbox.isError ? <div className="report-error">Your notification inbox could not be loaded. <button onClick={() => inbox.refetch()}>Retry</button></div> : rows.length ? <div className="notification-list">
        {rows.map((item: NotificationItem) => <article className={`notification-row ${item.read ? "" : "notification-unread"}`} key={item.id}>
          <span className={`notification-severity severity-${item.severity}`}><Bell size={16}/></span>
          <div className="notification-copy"><div className="notification-title-line"><strong>{item.title}</strong><span>{item.severity}</span></div><p>{item.message}</p><small><Clock3 size={12}/> {formatDate(item.createdAt)} {item.category ? `· ${item.category}` : ""}</small></div>
          <div className="notification-actions">
            {!item.read && <button disabled={readMutation.isPending} onClick={() => readMutation.mutate(item.id)}><Mail size={13}/> Mark read</button>}
            {!item.acknowledged && <button disabled={acknowledgeMutation.isPending} onClick={() => acknowledgeMutation.mutate(item.id)}><CheckCheck size={13}/> Acknowledge</button>}
            {item.acknowledged && <span className="notification-acknowledged"><ShieldCheck size={13}/> Acknowledged</span>}
          </div>
        </article>)}
      </div> : <div className="report-empty"><Bell size={22}/><strong>No notifications found</strong><span>There are no notifications matching this filter.</span></div>}
      {(readMutation.isError || acknowledgeMutation.isError) && <div className="report-error">The notification update could not be saved. Refresh the inbox and try again.</div>}
    </div>
    <p className="report-footnote"><ShieldCheck size={14}/> Notifications are retrieved and updated through your authenticated account. Delivery depends on configured backend providers and registered devices.</p>
  </section>;
}
