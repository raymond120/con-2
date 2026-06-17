import { http } from "../client";
import { buckets } from "../../security";
import { AppError } from "../errors";
import type { SubmitRequestBody, SubmitRequestResponse } from "../contracts";

/**
 * POST /v1/customer/requests
 *
 * Schema is whitelisted (`forbidNonWhitelisted: true`) — sending anything
 * outside `{ serviceCode, text }` produces a 400. The route accepts
 * `serviceCode: "auto"` as a router hint.
 *
 * Client-side: a tiny token bucket protects against double-tap storms.
 */
export async function submitRequest(
  body: SubmitRequestBody,
  opts: { idempotencyKey: string },
): Promise<SubmitRequestResponse> {
  if (!buckets.submitRequest.tryTake()) {
    throw new AppError({
      kind: "rate_limited",
      message: "Client rate limit",
      endpoint: "POST /customer/requests",
    });
  }
  return http.post<SubmitRequestResponse>("/customer/requests", body, {
    idempotencyKey: opts.idempotencyKey,
  });
}
