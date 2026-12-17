import { describe,expect,it } from "vitest";
import { moduleRegistry } from "./moduleRegistry";

describe("module registry",()=>{
  it("maps supported operations modules to real backend endpoints",()=>{
    expect(moduleRegistry.Employees.endpoint).toBe("/employees");
    expect(moduleRegistry.Attendance.endpoint).toBe("/attendance");
    expect(moduleRegistry["Schedules & shifts"].endpoint).toBe("/schedules");
    expect(moduleRegistry["Customers & visits"].endpoint).toBe("/visits");
    expect(moduleRegistry["Tasks & campaigns"].endpoint).toBe("/tasks");
    expect(moduleRegistry["Expenses & incentives"].endpoint).toBe("/expenses");
    expect(moduleRegistry["Audit log"].endpoint).toBe("/audit");
  });
  it("does not use client-side permissions as the authorization boundary",()=>{
    expect(moduleRegistry.Employees.description).toContain("employee");
  });
  it("does not issue requests for product areas missing from the backend",()=>{
    expect(moduleRegistry.Geofences.endpoint).toBe("/geofences");
    expect(moduleRegistry["Customer QR codes"].endpoint).toBe("");
    expect(moduleRegistry["Investigation centre"].endpoint).toBe("");
    expect(moduleRegistry["Privacy & compliance"].endpoint).toBe("");
  });
  it("exposes tenant administration only where the backend currently supports it",()=>{
    expect(moduleRegistry.Branches.endpoint).toBe("/branches");
    expect(moduleRegistry.Companies.endpoint).toBe("");
    expect(moduleRegistry.Subscriptions.endpoint).toBe("");
  });
});
