export type PortalKind = "company" | "customer" | "platform";
export type UserRole =
  | "Company Owner"
  | "Company Admin"
  | "HR Admin"
  | "Field Manager"
  | "Regional Manager"
  | "Finance Manager"
  | "Auditor"
  | "Field Employee"
  | "FieldGuard Super Admin"
  | "Customer";

export interface SessionUser {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  tenantId?: string;
  branchName?: string;
  permissions: string[];
}

export interface NavigationItem {
  id: string;
  label: string;
  icon: string;
  path: string;
  permission?: string;
  group: string;
}
