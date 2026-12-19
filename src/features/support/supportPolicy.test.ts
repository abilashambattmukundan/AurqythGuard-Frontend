import { describe, expect, it } from "vitest";
import { validateSupportComment, validateSupportTicketDraft } from "./supportPolicy";

describe("support ticket validation", () => {
  const valid = { subject: "Cannot access roster", category: "access", priority: "normal", description: "The roster page returns an access error." };
  it("accepts a valid support ticket", () => expect(validateSupportTicketDraft(valid)).toBeNull());
  it("rejects an empty subject", () => expect(validateSupportTicketDraft({ ...valid, subject: " " })).not.toBeNull());
  it("rejects unknown categories", () => expect(validateSupportTicketDraft({ ...valid, category: "security-root" })).not.toBeNull());
  it("rejects descriptions over the limit", () => expect(validateSupportTicketDraft({ ...valid, description: "x".repeat(5001) })).not.toBeNull());
  it("accepts a bounded comment", () => expect(validateSupportComment("Please investigate this issue.")).toBeNull());
  it("rejects an empty comment", () => expect(validateSupportComment("  ")).not.toBeNull());
});
