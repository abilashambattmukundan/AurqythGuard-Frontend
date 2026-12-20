import { api } from "./api";
import type { NavigationItem, UserRole } from "../types";

// Navigation is intentionally loaded from the API at runtime. This local registry
// only defines known route metadata and is not an authorization boundary.
export interface NavigationResponse {
  items: NavigationItem[];
  version: string;
}

export const roleFallbackModules: Partial<Record<UserRole, string[]>> = {
  "Company Owner": ["overview","live-operations","employees","attendance","schedules","customers-visits","routes","tasks","verification","risk","expenses","reports","settings","privacy","audit","support","branches","departments","territories","policies","roles","devices","sessions","leave","geofences","activity","customer-qr","dynamic-verification","visit-evidence","customer-discovery","visit-lifecycle","fraud-rules","device-integrity","identity-verification","collusion","evidence-audit","risk-scoring","investigations","campaigns","sales","performance","daily-reports","reimbursements","incentives","notifications","advanced-analytics","hr-payroll","office-attendance","employee-onboarding","hr-approvals","tickets","territory-analytics","billing-invoices"],
  "Company Admin": ["overview","live-operations","employees","attendance","schedules","customers-visits","routes","tasks","verification","risk","expenses","reports","settings","privacy","branches","departments","territories","policies","devices","sessions","leave","geofences","activity","customer-qr","dynamic-verification","visit-evidence","customer-discovery","visit-lifecycle","fraud-rules","device-integrity","identity-verification","collusion","evidence-audit","risk-scoring","investigations","campaigns","sales","performance","daily-reports","reimbursements","incentives","notifications","advanced-analytics","hr-payroll","office-attendance","employee-onboarding","hr-approvals","tickets","territory-analytics"],
  "HR Admin": ["overview","employees","attendance","schedules","leave","privacy","performance","hr-payroll","office-attendance","employee-onboarding","hr-approvals","tickets"],
  "Field Manager": ["overview","live-operations","employees","customers-visits","routes","tasks","verification","geofences","activity","customer-qr","dynamic-verification","visit-evidence","customer-discovery","visit-lifecycle","campaigns","sales","hr-approvals","tickets"],
  "Regional Manager": ["overview","live-operations","employees","attendance","customers-visits","routes","reports","branches","territories","geofences","activity","performance","advanced-analytics","territory-analytics","tickets"],
  "Finance Manager": ["overview","expenses","reports","reimbursements","incentives","sales","hr-payroll","hr-approvals","tickets"],
  Auditor: ["overview","verification","risk","reports","audit","privacy","fraud-rules","device-integrity","identity-verification","collusion","evidence-audit","risk-scoring","investigations"],
  "Field Employee": ["overview","attendance","customers-visits","tasks","expenses","privacy","leave","daily-reports","notifications","my-requests","my-payslips","my-documents","tickets"],
  "FieldGuard Super Admin": ["platform-overview","companies","subscriptions","usage","security","audit","support","announcements","compliance"],
};

export async function getNavigation(): Promise<NavigationResponse> {
  try {
    const response = await api.get<NavigationResponse>("/identity/me/navigation");
    return response.data;
  } catch {
    // The current backend authorizes operations through permission claims and
    // does not publish a navigation catalogue yet. App.tsx uses role fallbacks.
    return { items: [], version: "local-role-fallback" };
  }
}
