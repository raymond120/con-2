/**
 * Payments contracts.
 *
 * NOTE: the current BE `POST /v1/payments/checkout` route in
 * `apps/api/src/payments/payments.controller.ts` is OPERATOR-only
 * (`@UseGuards(JwtAuthGuard, RbacGuard)`, `@Roles(ADMIN, MANAGER, OPERATOR)`).
 *
 * A customer-facing checkout endpoint does not exist yet. These types are
 * defined as the **expected shape** for the upcoming endpoint
 * (`POST /v1/customer/payments/checkout`) so the FE can be built in
 * parallel and the contract reviewed with the BE team.
 */
export type CheckoutRequest = {
  ticketId: string;
  /** App scheme deep link, e.g. `qatarconcierge://payments/return`. */
  returnUrl: string;
  /** Client-generated idempotency key (uuid). */
  idempotencyKey: string;
};

export type CheckoutSession = {
  /** Provider session id, opaque to the client. */
  sessionId: string;
  /** Hosted checkout URL to open in an in-app browser. */
  hostedUrl: string;
  /** Provider name (`stripe`, `skipcash`, `mock`). */
  provider: string;
  /** Server-provided expiry — clients should close the browser after this. */
  expiresAt: string;
};

export type PaymentStatus =
  | "PENDING"
  | "AUTHORIZED"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED";
