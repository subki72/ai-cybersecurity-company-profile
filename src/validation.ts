import { z } from "zod";

const ANGLE_BRACKETS_PATTERN = /[<>]/g;

function stripControlChars(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += input[i];
    } else {
      out += " ";
    }
  }
  return out;
}

/** Strict RFC-aligned email format check shared across backend validation. */
export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export const MAX_NAME_LENGTH = 100;
export const MIN_NAME_LENGTH = 2;
export const MAX_EMAIL_LENGTH = 254;
export const MIN_MESSAGE_LENGTH = 10;
export const MAX_MESSAGE_LENGTH = 2000;

/**
 * Normalize untrusted user input by trimming, removing ASCII control characters,
 * and stripping raw HTML angle brackets to neutralize stored XSS vectors.
 */
export function sanitizePlainText(input: string): string {
  return stripControlChars(input).replace(ANGLE_BRACKETS_PATTERN, "").replace(/\s+/g, " ").trim();
}

/** Zod schema validating contact inquiry payloads from POST /api/contact. */
export const ContactSubmissionSchema = z.object({
  name: z
    .string({ required_error: "Full name is required" })
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(MIN_NAME_LENGTH, `Full name must be at least ${MIN_NAME_LENGTH} characters`)
        .max(MAX_NAME_LENGTH, `Full name must not exceed ${MAX_NAME_LENGTH} characters`),
    ),
  email: z
    .string({ required_error: "Email address is required" })
    .transform((val) => val.trim().toLowerCase())
    .pipe(
      z
        .string()
        .max(MAX_EMAIL_LENGTH, `Email must not exceed ${MAX_EMAIL_LENGTH} characters`)
        .regex(EMAIL_REGEX, "Please enter a valid email address"),
    ),
  message: z
    .string({ required_error: "Message is required" })
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(MIN_MESSAGE_LENGTH, `Message must be at least ${MIN_MESSAGE_LENGTH} characters`)
        .max(MAX_MESSAGE_LENGTH, `Message must not exceed ${MAX_MESSAGE_LENGTH} characters`),
    ),
  company: z
    .string()
    .optional()
    .transform((val) => (val ? sanitizePlainText(val) : undefined))
    .pipe(z.string().max(120, "Company name must not exceed 120 characters").optional()),
  packageTier: z.enum(["basic", "blockchain", "enterprise", "general"]).default("general"),
});

/** Zod schema validating footer newsletter subscription payloads. */
export const NewsletterSchema = z.object({
  email: z
    .string({ required_error: "Email address is required" })
    .transform((val) => val.trim().toLowerCase())
    .pipe(
      z
        .string()
        .max(MAX_EMAIL_LENGTH, `Email must not exceed ${MAX_EMAIL_LENGTH} characters`)
        .regex(EMAIL_REGEX, "Please enter a valid email address"),
    ),
});

/** Validated contact inquiry DTO. */
export type ContactSubmission = z.infer<typeof ContactSubmissionSchema>;

/** Validated newsletter subscription DTO. */
export type NewsletterSubscription = z.infer<typeof NewsletterSchema>;

/** Discriminated validation result returning sanitized data or field-level error map. */
export type ValidationResult<T> =
  { ok: true; data: T } | { ok: false; errors: Record<string, string[]> };

function formatZodIssues(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "_root";
    if (!fieldErrors[key]) {
      fieldErrors[key] = [];
    }
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

/** Validate and sanitize an incoming contact form payload. */
export function validateContactPayload(payload: unknown): ValidationResult<ContactSubmission> {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return {
      ok: false,
      errors: { _root: ["Request body must be a JSON object"] },
    };
  }
  const parsed = ContactSubmissionSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, errors: formatZodIssues(parsed.error) };
  }
  return { ok: true, data: parsed.data };
}

/** Validate and normalize an incoming newsletter subscription payload. */
export function validateNewsletterPayload(
  payload: unknown,
): ValidationResult<NewsletterSubscription> {
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return {
      ok: false,
      errors: { _root: ["Request body must be a JSON object"] },
    };
  }
  const parsed = NewsletterSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, errors: formatZodIssues(parsed.error) };
  }
  return { ok: true, data: parsed.data };
}
