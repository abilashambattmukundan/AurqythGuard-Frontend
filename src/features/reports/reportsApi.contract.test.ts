import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../lib/api";
import {
  getPerformanceAnalytics,
  getReportsAnalytics,
  getTerritoryAnalytics,
} from "./reportsApi";

vi.mock("../../lib/api", () => ({
  api: { get: vi.fn() },
}));

const filters = { from: "2026-12-01", to: "2026-12-22", branchId: "branch-123" };
const params = { from: filters.from, to: filters.to, branchId: filters.branchId };

describe("reporting frontend/backend contract adapters", () => {
  beforeEach(() => vi.mocked(api.get).mockReset());

  it("loads overview, attendance, CRM and visits using the same bounded branch filters", async () => {
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: { activeEmployees: 8, attendanceEvents: 12, attendanceAwaitingReview: 1, expensesAwaitingReview: 2 } } as never)
      .mockResolvedValueOnce({ data: { daily: [{ date: "2026-12-01T00:00:00", total: 12, accepted: 10, pendingReview: 1, rejected: 1 }] } } as never)
      .mockResolvedValueOnce({ data: { total: 4, consented: 3, statuses: [{ status: "New", count: 4 }], sources: [] } } as never)
      .mockResolvedValueOnce({ data: { total: 5, statuses: [{ status: "Planned", count: 5 }] } } as never);

    const result = await getReportsAnalytics(filters);

    expect(api.get).toHaveBeenNthCalledWith(1, "/reports/overview", { params });
    expect(api.get).toHaveBeenNthCalledWith(2, "/reports/attendance", { params });
    expect(api.get).toHaveBeenNthCalledWith(3, "/reports/crm", { params });
    expect(api.get).toHaveBeenNthCalledWith(4, "/reports/visits", { params });
    expect(result.metrics.find((metric) => metric.key === "leads")?.value).toBe(4);
    expect(result.metrics.find((metric) => metric.key === "visits")?.value).toBe(5);
    expect(result.trend).toEqual([{ date: "2026-12-01", value: 12 }]);
  });

  it("maps the backend performance contract without inventing fields", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: {
      generatedAt: "2026-12-22T10:00:00Z",
      totals: { assigned: 10, accepted: 8, inProgress: 3, completed: 5, cancelled: 1, overdue: 2, completionRate: 50 },
      employees: [{ employeeId: "e1", employeeCode: "EMP-1", employeeName: "Test Employee", assigned: 10, completed: 5, inProgress: 3, overdue: 2, completionRate: 50 }],
      daily: [{ date: "2026-12-22", completed: 5 }],
    } } as never);

    const result = await getPerformanceAnalytics(filters);

    expect(api.get).toHaveBeenCalledWith("/reports/performance", { params });
    expect(result.metrics.find((metric) => metric.key === "taskCompletionRate")?.value).toBe(50);
    expect(result.details?.[0].rows[0]).toMatchObject({ employeeName: "Test Employee", assigned: 10, completed: 5 });
  });

  it("maps the backend territory contract and preserves the selected branch/date range", async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: {
      generatedAt: "2026-12-22T10:00:00Z",
      totals: { routes: 3, publishedRoutes: 2, inProgressRoutes: 1, completedRoutes: 1, cancelledRoutes: 0, stops: 12, completedStops: 8, skippedStops: 1, pendingStops: 3, completionRate: 66.7 },
      territories: [{ territoryId: "t1", territoryName: "North", routes: 3, completedRoutes: 1, stops: 12, completedStops: 8, skippedStops: 1, completionRate: 66.7 }],
      daily: [{ date: "2026-12-22", routes: 3 }],
    } } as never);

    const result = await getTerritoryAnalytics(filters);

    expect(api.get).toHaveBeenCalledWith("/reports/territories", { params });
    expect(result.metrics.find((metric) => metric.key === "routes")?.value).toBe(3);
    expect(result.details?.[0].rows[0]).toMatchObject({ territoryName: "North", stops: 12, completedStops: 8 });
  });
});
