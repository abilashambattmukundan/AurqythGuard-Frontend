import { z } from "zod";
import { api } from "./api";

export const sessionSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  email: z.string().email(),
  role: z.enum([
    "Company Owner","Company Admin","HR Admin","Field Manager","Regional Manager",
    "Finance Manager","Auditor","Field Employee","FieldGuard Super Admin","Customer",
  ]),
  tenantId: z.string().optional(),
  branchName: z.string().optional(),
  permissions: z.array(z.string()),
});

export type ValidatedSession = z.infer<typeof sessionSchema>;

export async function getCurrentSession(): Promise<ValidatedSession> {
  const response = await api.get("/identity/me");
  return sessionSchema.parse(response.data);
}

export async function signOut(): Promise<void> {
  await api.post("/identity/logout");
}
