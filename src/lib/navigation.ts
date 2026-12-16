import type { NavigationItem, UserRole } from "../types";

// Navigation is intentionally loaded from the API at runtime. This local registry
// only defines known route metadata and is not an authorization boundary.
export interface NavigationResponse {
  items: NavigationItem[];
  version: string;
}

export const roleFallbackModules: Partial<Record<UserRole, string[]>> = {
  "Company Owner": ["overview","live-operations","employees","attendance","schedules","customers-visits","routes","tasks","verification","risk","expenses","reports","settings","privacy","audit","support"],
  "Company Admin": ["overview","live-operations","employees","attendance","schedules","customers-visits","routes","tasks","verification","risk","expenses","reports","settings","privacy"],
  "HR Admin": ["overview","employees","attendance","schedules","privacy"],
  "Field Manager": ["overview","live-operations","employees","customers-visits","routes","tasks","verification"],
  "Regional Manager": ["overview","live-operations","employees","attendance","customers-visits","routes","reports"],
  "Finance Manager": ["overview","expenses","reports"],
  Auditor: ["overview","verification","risk","reports","audit","privacy"],
  "Field Employee": ["overview","attendance","customers-visits","tasks","expenses","privacy"],
  "FieldGuard Super Admin": ["platform-overview","companies","subscriptions","usage","security","audit","support"],
};

export async function getNavigation(): Promise<NavigationResponse> {
  const { api } = await import("./api");
  const response = await api.get<NavigationResponse>("/identity/me/navigation");
  return response.data;
}
