
import { describe, expect, it } from "vitest";
import { buildReportQuery, formatMetric, validateReportFilters, type ReportFilters } from "./reportPolicy";

const valid: ReportFilters = { from: "2026-12-01", to: "2026-12-18", branchId: "", employeeId: "", departmentId: "" };

describe("report filter policy", () => {
  it("accepts a valid bounded date range", () => expect(validateReportFilters(valid)).toBeNull());
  it("requires both dates", () => expect(validateReportFilters({ ...valid, from: "" })).not.toBeNull());
  it("rejects a reversed date range", () => expect(validateReportFilters({ ...valid, from: "2026-12-20" })).not.toBeNull());
  it("rejects periods longer than 366 days", () => expect(validateReportFilters({ ...valid, from: "2024-01-01", to: "2026-12-18" })).not.toBeNull());
  it("omits empty optional filters from API query", () => expect(buildReportQuery({ ...valid, branchId: "branch-1" })).toEqual({ from: valid.from, to: valid.to, branchId: "branch-1" }));
  it("formats finite metrics using Indian number grouping", () => expect(formatMetric(12500)).toBe("12,500"));
  it("does not display invalid metric values", () => expect(formatMetric(Number.NaN)).toBe("—"));
});
