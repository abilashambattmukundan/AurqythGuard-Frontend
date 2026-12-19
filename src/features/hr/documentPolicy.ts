
export const MAX_EMPLOYEE_DOCUMENT_BYTES = 25 * 1024 * 1024;
export const ALLOWED_EMPLOYEE_DOCUMENT_TYPES = new Set([
  "application/pdf", "image/png", "image/jpeg",
]);

export function validateEmployeeDocument(file: Pick<File, "size" | "type" | "name"> | null): string | null {
  if (!file) return "Choose a document to upload.";
  const extensionAllowed = /\.(pdf|png|jpe?g)$/i.test(file.name);
  if (!ALLOWED_EMPLOYEE_DOCUMENT_TYPES.has(file.type) || !extensionAllowed) {
    return "Only PDF, PNG and JPEG documents are supported.";
  }
  if (file.size <= 0) return "The selected file is empty.";
  if (file.size > MAX_EMPLOYEE_DOCUMENT_BYTES) return "The document must be 25 MB or smaller.";
  return null;
}

export function documentLifecycleLabel(row: Record<string, unknown>): string {
  const status = row.reviewStatus ?? row.status ?? row.state;
  return typeof status === "string" && status.trim() ? status : "Status not supplied by API";
}

export function documentExpiryLabel(row: Record<string, unknown>): string {
  const raw = row.expiresAt ?? row.expiryDate;
  if (typeof raw !== "string" || !raw) return "Expiry date not supplied by API";
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? "Expiry date unavailable" : `Expires ${parsed.toLocaleDateString("en-IN")}`;
}
