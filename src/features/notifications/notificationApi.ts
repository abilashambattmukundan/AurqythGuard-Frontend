
import { api } from "../../lib/api";

export type NotificationSeverity = "info" | "warning" | "success" | "critical";
export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  severity: NotificationSeverity;
  read: boolean;
  acknowledged?: boolean;
  category?: string;
  actionUrl?: string | null;
}

export interface NotificationPreferences {
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  categories: Record<string, boolean>;
}

function itemsOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const value = data as { items?: unknown; data?: unknown };
    if (Array.isArray(value.items)) return value.items as T[];
    if (Array.isArray(value.data)) return value.data as T[];
  }
  return [];
}

/** Retrieves only notifications visible to the authenticated user. */
export async function getNotifications(take = 10): Promise<NotificationItem[]> {
  const response = await api.get("/notifications/inbox", { params: { page: 1, pageSize: Math.min(Math.max(take, 1), 100) } });
  return itemsOf<Record<string, unknown>>(response.data).map(item => ({
    id: String(item.id ?? ""), title: String(item.title ?? ""), message: String(item.body ?? ""),
    createdAt: String(item.createdAt ?? ""), severity: "info" as const,
    read: Boolean(item.isRead ?? item.readAt ?? item.read), acknowledged: Boolean(item.acknowledgedAt ?? item.acknowledged), category: typeof item.category === "string" ? item.category : undefined,
  }));
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await api.patch(`/notifications/inbox/${encodeURIComponent(notificationId)}/read`);
}

export async function acknowledgeNotification(notificationId: string): Promise<void> {
  await api.post(`/notifications/inbox/${encodeURIComponent(notificationId)}/acknowledgement`);
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const response = await api.get<NotificationPreferences>("/notifications/preferences");
  return response.data;
}

export async function updateNotificationPreferences(
  preferences: NotificationPreferences,
): Promise<NotificationPreferences> {
  const response = await api.put<NotificationPreferences>("/notifications/preferences", preferences);
  return response.data;
}
