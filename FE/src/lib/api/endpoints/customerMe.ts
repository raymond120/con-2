import { http } from "../client";
import type { CustomerSelf, Locale } from "../contracts";

/** GET /v1/customer/me */
export function getMe(): Promise<CustomerSelf> {
  return http.get<CustomerSelf>("/customer/me");
}

export type PatchMeBody = {
  fullName?: string;
  preferredName?: string;
  email?: string | null;
  language?: Locale;
  preferences?: Record<string, unknown>;
};

/** PATCH /v1/customer/me */
export function patchMe(body: PatchMeBody): Promise<CustomerSelf> {
  return http.patch<CustomerSelf>("/customer/me", body);
}
