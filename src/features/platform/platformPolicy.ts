export const platformSections = [
  "Companies",
  "Onboarding applications",
  "Plans & features",
  "Subscriptions",
  "Usage & infrastructure",
  "Billing & invoices",
  "Security centre",
  "Global audit log",
  "Support desk",
  "Platform announcements",
  "Security & compliance",
] as const;

export type PlatformSectionKey = (typeof platformSections)[number];

export function validatePlatformDraft(section: PlatformSectionKey, values: Record<string, string>): string | null {
  const required: Partial<Record<PlatformSectionKey, string[]>> = {
    
    "Plans & features": ["code", "name", "currency", "monthlyPrice", "annualPrice", "maxEmployees", "maxBranches", "trialDays", "features"],
    "Subscriptions": ["tenantId", "planId", "billingCycle", "startAt", "renewalAt"],
    "Platform announcements": ["title", "body", "audience"],
  };
  for (const key of required[section] ?? []) {
    if (!values[key]?.trim()) return `${key} is required.`;
  }
  if (section === "Plans & features") {
    if (!Number.isFinite(Number(values.monthlyPrice)) || Number(values.monthlyPrice) < 0) return "Monthly price must be a non-negative number.";
    if (!Number.isInteger(Number(values.maxEmployees)) || Number(values.maxEmployees) < 1) return "Employee limit must be a positive whole number.";
    if (!Number.isInteger(Number(values.maxBranches)) || Number(values.maxBranches) < 1) return "Branch limit must be a positive whole number.";
    if (!Number.isInteger(Number(values.trialDays)) || Number(values.trialDays) < 0) return "Trial days must be a non-negative whole number.";
    if (!Number.isFinite(Number(values.annualPrice)) || Number(values.annualPrice) < 0) return "Annual price must be a non-negative number.";
    if (!values.features.split(",").map((item) => item.trim()).filter(Boolean).length) return "Add at least one feature key.";
    if (!/^[A-Z]{3}$/.test(values.currency.trim().toUpperCase())) return "Currency must be a three-letter ISO currency code.";
  }
  if (section === "Subscriptions" && new Date(values.renewalAt) < new Date(values.startAt)) {
    return "Renewal date cannot be earlier than the subscription start date.";
  }
  return null;
}
