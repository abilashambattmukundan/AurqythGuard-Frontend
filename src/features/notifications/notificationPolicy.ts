
import type { NotificationItem } from "./notificationApi";

export type NotificationFilter = "all" | "unread" | "unacknowledged";

export function filterNotifications(
  items: NotificationItem[],
  filter: NotificationFilter,
  search: string,
): NotificationItem[] {
  const query = search.trim().toLocaleLowerCase();
  return items.filter((item) => {
    if (filter === "unread" && item.read) return false;
    if (filter === "unacknowledged" && item.acknowledged) return false;
    if (!query) return true;
    return [item.title, item.message, item.category ?? ""].some((part) =>
      part.toLocaleLowerCase().includes(query),
    );
  });
}

export function countUnreadNotifications(items: NotificationItem[]): number {
  return items.filter((item) => !item.read).length;
}

export function validateNotificationPreferences(value: unknown): value is {
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  categories: Record<string, boolean>;
} {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.emailEnabled !== "boolean" ||
    typeof candidate.pushEnabled !== "boolean" ||
    typeof candidate.inAppEnabled !== "boolean" ||
    !candidate.categories ||
    typeof candidate.categories !== "object" ||
    Array.isArray(candidate.categories)
  ) return false;
  return Object.values(candidate.categories as Record<string, unknown>).every((item) => typeof item === "boolean");
}
