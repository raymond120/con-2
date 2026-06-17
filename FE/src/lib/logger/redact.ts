/**
 * Centralized PII / secret scrubber. Use everywhere data crosses into a log
 * transport or breadcrumb. Conservative by design — over-redaction is fine,
 * leakage is not.
 */

const SENSITIVE_KEY = /(authorization|cookie|set-cookie|x-api-key|api[_-]?key|token|access[_-]?token|refresh[_-]?token|password|secret|otp|code|email|phone|phoneE164|nationalId|qid|passport|iban|card|cvv|cvc)/i;

/** E.164 phone numbers (e.g. +97412345678). */
const PHONE_RE = /\+?\d[\d\s().-]{7,}\d/g;

/** Anything that looks like a JWT. */
const JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;

/** Bearer / Basic / API-key prefixes. */
const BEARER_RE = /\b(Bearer|Basic|ApiKey|Token)\s+[A-Za-z0-9._\-+/=]{8,}/gi;

/** Email addresses. */
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.-]+/g;

const REDACTED = "[REDACTED]";

export function redactString(input: string): string {
  if (!input) return input;
  return input
    .replace(JWT_RE, REDACTED)
    .replace(BEARER_RE, REDACTED)
    .replace(EMAIL_RE, REDACTED)
    .replace(PHONE_RE, REDACTED);
}

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[depth-cut]";
  if (value == null) return value;
  const t = typeof value;
  if (t === "string") return redactString(value as string);
  if (t === "number" || t === "boolean" || t === "bigint") return value;
  if (Array.isArray(value)) return value.map((v) => redactValue(v, depth + 1));
  if (t === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY.test(k)) {
        out[k] = REDACTED;
        continue;
      }
      out[k] = redactValue(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

export function redactError(err: unknown): { name: string; message: string; stack?: string } {
  if (err instanceof Error) {
    return {
      name: err.name,
      message: redactString(err.message),
      stack: err.stack ? redactString(err.stack) : undefined,
    };
  }
  return { name: "NonError", message: redactString(String(err)) };
}
