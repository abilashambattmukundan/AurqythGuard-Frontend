export const SUPPORT_CATEGORIES = ["access", "attendance", "payroll", "device", "workplace", "other"] as const;
export const SUPPORT_PRIORITIES = ["low", "normal", "high"] as const;
export const SUPPORT_STATUSES = ["open", "in-progress", "waiting-for-requester", "resolved", "closed"] as const;

export type SupportTicketDraft = {
  subject: string;
  category: string;
  priority: string;
  description: string;
};

export function validateSupportTicketDraft(draft: SupportTicketDraft): string | null {
  if (!draft.subject.trim() || draft.subject.trim().length > 160) return "Subject must contain 1–160 characters.";
  if (!SUPPORT_CATEGORIES.includes(draft.category as (typeof SUPPORT_CATEGORIES)[number])) return "Choose a valid support category.";
  if (!SUPPORT_PRIORITIES.includes(draft.priority as (typeof SUPPORT_PRIORITIES)[number])) return "Choose a valid priority.";
  if (!draft.description.trim() || draft.description.trim().length > 5000) return "Description must contain 1–5000 characters.";
  return null;
}

export function validateSupportComment(message: string): string | null {
  return message.trim().length > 0 && message.trim().length <= 5000 ? null : "Comment must contain 1–5000 characters.";
}
