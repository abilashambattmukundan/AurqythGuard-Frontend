import type { UserRole } from "../types";

const entraOnlyRoles = new Set<UserRole>([
  "Company Owner", "Company Admin", "HR Admin", "FieldGuard Super Admin",
]);

export function requiresEntra(role: UserRole): boolean {
  return entraOnlyRoles.has(role);
}

export function authenticationProvider(role: UserRole): "entra" | "application" {
  return requiresEntra(role) ? "entra" : "application";
}
