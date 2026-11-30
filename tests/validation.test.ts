import { describe, expect, it } from "vitest";
import {
  sanitizePlainText,
  validateContactPayload,
  validateNewsletterPayload,
} from "../src/validation.js";

describe("validation schemas and sanitization", () => {
  it("should sanitize angle brackets and ASCII control characters from untrusted text", () => {
    const raw = "  Alice\u0007 <script>alert(1)</script>   Admin  ";
    expect(sanitizePlainText(raw)).toBe("Alice scriptalert(1)/script Admin");
  });

  it("should accept and normalize a valid contact inquiry payload", () => {
    const result = validateContactPayload({
      name: "  Jane   Smith  ",
      email: "  JANE.SMITH@Enterprise.IO ",
      message: "We need an external LLM and blockchain audit for Q2.",
      company: "  TechCorp <AI> ",
      packageTier: "blockchain",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.name).toBe("Jane Smith");
      expect(result.data.email).toBe("jane.smith@enterprise.io");
      expect(result.data.company).toBe("TechCorp AI");
      expect(result.data.packageTier).toBe("blockchain");
    }
  });

  it("should reject whitespace-only names, invalid emails, and overly short messages", () => {
    const result = validateContactPayload({
      name: "   ",
      email: "not-an-email",
      message: "short",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toBeDefined();
      expect(result.errors.email).toBeDefined();
      expect(result.errors.message).toBeDefined();
    }
  });

  it("should reject non-object payloads for contact and newsletter validators", () => {
    const contactResult = validateContactPayload(["unexpected-array"]);
    const newsletterResult = validateNewsletterPayload(null);

    expect(contactResult.ok).toBe(false);
    expect(newsletterResult.ok).toBe(false);
    if (!contactResult.ok && !newsletterResult.ok) {
      expect(contactResult.errors._root[0]).toContain("JSON object");
      expect(newsletterResult.errors._root[0]).toContain("JSON object");
    }
  });

  it("should validate and lowercase corporate newsletter email addresses", () => {
    const okResult = validateNewsletterPayload({ email: "  CISO@CyberSecure.Org " });
    const badResult = validateNewsletterPayload({ email: "invalid@domain" });

    expect(okResult.ok).toBe(true);
    if (okResult.ok) {
      expect(okResult.data.email).toBe("ciso@cybersecure.org");
    }
    expect(badResult.ok).toBe(false);
  });
});
