import { http } from "../client";
import { buckets } from "../../security";
import { AppError } from "../errors";
import type {
  RequestOtpBody,
  RequestOtpResponse,
  VerifyOtpBody,
  VerifyOtpResponse,
} from "../contracts";

/**
 * Auth endpoints (M3 — auth workstream).
 *
 * Defined but UNUSED until the auth UI lands. We expose the calls here so
 * the contract is review-ready and the test harness can exercise them.
 */

/** POST /v1/customer/auth/request-otp */
export async function requestOtp(body: RequestOtpBody): Promise<RequestOtpResponse> {
  if (!buckets.otp.tryTake()) {
    throw new AppError({
      kind: "rate_limited",
      message: "Client rate limit",
      endpoint: "POST /customer/auth/request-otp",
    });
  }
  return http.post<RequestOtpResponse>("/customer/auth/request-otp", body);
}

/** POST /v1/customer/auth/verify-otp */
export function verifyOtp(body: VerifyOtpBody): Promise<VerifyOtpResponse> {
  return http.post<VerifyOtpResponse>("/customer/auth/verify-otp", body);
}

/** POST /v1/customer/auth/logout */
export function logout(): Promise<{ ok: true }> {
  return http.post<{ ok: true }>("/customer/auth/logout");
}
