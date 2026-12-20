import { z } from "zod";
import { api, clearAccessToken } from "./api";

export const sessionSchema = z.object({
  id: z.string(),
  displayName: z.string().min(1),
  email: z.string().email().or(z.literal("")),
  role: z.enum([
    "Company Owner", "Company Admin", "HR Admin", "Field Manager", "Regional Manager",
    "Finance Manager", "Auditor", "Field Employee", "FieldGuard Super Admin", "Customer",
  ]),
  tenantId: z.string().optional().nullable().transform((value) => value ?? undefined),
  branchName: z.string().optional().nullable().transform((value) => value ?? undefined),
  permissions: z.array(z.string()).default([]),
});

export type ValidatedSession = z.infer<typeof sessionSchema>;

export async function getCurrentSession(): Promise<ValidatedSession> {
  const response = await api.get("/identity/me");
  return sessionSchema.parse(response.data);
}

export async function signOut(): Promise<void> {
  try {
    await api.post("/identity/logout", {});
  } finally {
    clearAccessToken();
  }
}
