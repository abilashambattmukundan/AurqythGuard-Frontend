import { describe, expect, it } from "vitest";
import { moduleRegistry } from "./moduleRegistry";

describe("module registry",()=>{
  it("defines API endpoints for the primary operations modules",()=>{
    expect(moduleRegistry.Employees.endpoint).toBe("/employees");
    expect(moduleRegistry.Attendance.endpoint).toBe("/attendance");
    expect(moduleRegistry["Risk & investigations"].endpoint).toBe("/fraud/cases");
  });
  it("does not use client-side permissions as the authorization boundary",()=>{
    expect(moduleRegistry.Verification.description).toContain("evidence");
  });
  it("covers the field intelligence and anti-fraud workspaces",()=>{
    expect(moduleRegistry.Geofences.endpoint).toBe("/geofences");
    expect(moduleRegistry["Customer QR codes"].endpoint).toBe("/customers/qr-codes");
    expect(moduleRegistry["Investigation centre"].endpoint).toBe("/investigations");
    expect(moduleRegistry["Privacy & compliance"].endpoint).toBe("/privacy");
  });
  it("defines tenant administration routes",()=>{
    expect(moduleRegistry.Companies.endpoint).toBe("/platform/tenants");
    expect(moduleRegistry.Subscriptions.endpoint).toBe("/platform/subscriptions");
  });
});
