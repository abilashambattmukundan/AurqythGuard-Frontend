
import { describe, expect, it } from "vitest";
import { countUnreadNotifications, filterNotifications, validateNotificationPreferences } from "./notificationPolicy";
import type { NotificationItem } from "./notificationApi";

const notifications: NotificationItem[] = [
  { id: "1", title: "Visit verified", message: "A customer verified a visit.", createdAt: "2026-12-18T09:00:00Z", severity: "success", read: false, acknowledged: false, category: "visits" },
  { id: "2", title: "Attendance exception", message: "A late check-in needs review.", createdAt: "2026-12-18T08:00:00Z", severity: "warning", read: true, acknowledged: false, category: "attendance" },
  { id: "3", title: "Policy update", message: "A policy was updated.", createdAt: "2026-12-17T08:00:00Z", severity: "info", read: false, acknowledged: true, category: "policy" },
];

describe("notification policy", () => {
  it("counts unread items", () => expect(countUnreadNotifications(notifications)).toBe(2));
  it("filters unread notifications", () => expect(filterNotifications(notifications, "unread", "")).toHaveLength(2));
  it("filters unacknowledged notifications", () => expect(filterNotifications(notifications, "unacknowledged", "")).toHaveLength(2));
  it("searches title, message and category case-insensitively", () => expect(filterNotifications(notifications, "all", "ATTENDANCE")).toHaveLength(1));
  it("returns all matching notifications when the search is blank", () => expect(filterNotifications(notifications, "all", "  ")).toHaveLength(3));
  it("accepts valid notification preferences", () => expect(validateNotificationPreferences({ emailEnabled: true, pushEnabled: false, inAppEnabled: true, categories: { attendance: true } })).toBe(true));
  it("rejects malformed notification preferences", () => expect(validateNotificationPreferences({ emailEnabled: "yes", pushEnabled: false, inAppEnabled: true, categories: {} })).toBe(false));
});
