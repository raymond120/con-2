import { http } from "../client";
import { buckets } from "../../security";
import { AppError } from "../errors";
import type { CheckoutRequest, CheckoutSession } from "../contracts";

/**
 * Customer-facing checkout — **endpoint does not exist on BE yet**.
 *
 * The current `/v1/payments/checkout` route is operator-only
 * (RBAC: ADMIN, MANAGER, OPERATOR). Tracking BE PR for a customer-scoped
 * endpoint at `/v1/customer/payments/checkout`. Until then this call
 * resolves to a 404 if invoked.
 *
 * Wiring is M6 — keep this exported so the contract review can happen
 * against a real shape.
 */
export async function startCheckout(
  body: CheckoutRequest,
): Promise<CheckoutSession> {
  if (!buckets.payments.tryTake()) {
    throw new AppError({
      kind: "rate_limited",
      message: "Client rate limit",
      endpoint: "POST /customer/payments/checkout",
    });
  }
  return http.post<CheckoutSession>("/customer/payments/checkout", body, {
    idempotencyKey: body.idempotencyKey,
  });
}
