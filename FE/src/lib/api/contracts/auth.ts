import type { Locale } from "./common";

/**
 * Auth contracts (M3 — auth workstream).
 *
 * Mirrors `apps/api/src/customer-auth/customer-auth.controller.ts`. We
 * include the BE field names verbatim so the wire format is unambiguous.
 *
 * No flow code is wired in this PR — these types exist so the auth
 * workstream can drop in the endpoint files without touching the contract.
 */

export type RequestOtpBody = {
  phoneE164: string;
  fullName?: string;
  language?: Locale;
};

export type RequestOtpResponse = {
  /** BE returns 204 today, but reserve a body slot for resend cooldown. */
  cooldownSec?: number;
};

export type VerifyOtpBody = {
  phoneE164: string;
  /** Exactly 6 digits. */
  code: string;
};

export type VerifyOtpResponse = {
  customer: {
    id: string;
    phoneE164: string;
    fullName: string | null;
  };
};

export type SessionMeta = {
  customerId: string;
  expiresAt: number;
};
