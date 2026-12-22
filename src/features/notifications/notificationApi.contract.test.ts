import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../lib/api";
import {
  acknowledgeNotification,
  getNotificationPreferences,
  getNotifications,
  markNotificationRead,
  updateNotificationPreferences,
} from "./notificationApi";

vi.mock("../../lib/api", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn() },
}));

describe("notification frontend/backend contracts", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.post).mockReset();
    vi.mocked(api.patch).mockReset();
    vi.mocked(api.put).mockReset();
  });

  it("loads and maps the authenticated inbox contract", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { items: [{
      id: "notice-1",
      title: "Leave approved",
      body: "Your leave request was approved.",
      createdAt: "2026-12-22T10:00:00Z",
      category: "HR",
      readAt: null,
      acknowledgedAt: null,
    }] } } as never);

    const result = await getNotifications(20);

    expect(api.get).toHaveBeenCalledWith("/notifications/inbox", {
      params: { page: 1, pageSize: 20 },
    });
    expect(result[0]).toMatchObject({
      id: "notice-1",
      title: "Leave approved",
      message: "Your leave request was approved.",
      category: "HR",
      read: false,
      acknowledged: false,
    });
  });

  it("uses the exact read and acknowledgement lifecycle routes", async () => {
    vi.mocked(api.patch).mockResolvedValueOnce({} as never);
    vi.mocked(api.post).mockResolvedValueOnce({} as never);

    await markNotificationRead("notice/with space");
    await acknowledgeNotification("notice/with space");

    expect(api.patch).toHaveBeenCalledWith(
      "/notifications/inbox/notice%2Fwith%20space/read",
    );
    expect(api.post).toHaveBeenCalledWith(
      "/notifications/inbox/notice%2Fwith%20space/acknowledgement",
    );
  });

  it("reads and updates channel/category preferences using the backend contract", async () => {
    const preferences = {
      emailEnabled: true,
      pushEnabled: false,
      inAppEnabled: true,
      categories: { HR: true, Marketing: false },
    };
    vi.mocked(api.get).mockResolvedValueOnce({ data: preferences } as never);
    vi.mocked(api.put).mockResolvedValueOnce({ data: preferences } as never);

    await expect(getNotificationPreferences()).resolves.toEqual(preferences);
    await expect(updateNotificationPreferences(preferences)).resolves.toEqual(preferences);

    expect(api.get).toHaveBeenCalledWith("/notifications/preferences");
    expect(api.put).toHaveBeenCalledWith("/notifications/preferences", preferences);
  });
});
