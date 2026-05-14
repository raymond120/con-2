/**
 * Provider-agnostic payment interface. The rest of the system only ever
 * speaks to this — the actual integration (Stripe, SkipCash, mock) is
 * resolved by `PaymentRouter` based on the `PAYMENT_PROVIDER` env.
 *
 * All amounts are in QAR (the only currency we support today). Multi-
 * currency is out of scope for Phase 1.
 */

export interface CreateCheckoutInput {
  ticketId: string;
  customerId: string;
  amountQar: number;
  /** Where to send the customer after completion (success or cancel). */
  returnUrl: string;
  /** For receipts and provider-side line items. */
  description?: string;
  /** Tenant id is forwarded so adapters can scope provider keys per tenant later. */
  tenantId: string;
}

export interface CreateCheckoutResult {
  /** Stable identifier we can correlate webhook callbacks against. */
  providerRef: string;
  /** URL to redirect the customer to. Empty string when the provider works in-app. */
  redirectUrl: string;
}

export interface RefundInput {
  /** The ledger Transaction id we want to refund. */
  transactionId: string;
  amountQar: number;
  reason?: string;
}

export interface RefundResult {
  providerRef: string;
}

export interface WebhookEvent {
  providerRef: string;
  status: "succeeded" | "failed" | "pending" | "cancelled";
  /** Verified payload kept for audit. */
  rawEvent?: unknown;
}

export interface PaymentProvider {
  /** Stable lowercase id, e.g. "stripe". Surfaces in URLs and audit logs. */
  readonly id: string;
  /** Human-friendly label. */
  readonly label: string;

  /**
   * `true` when the provider's required env keys are configured. UI uses
   * this to render a "checkout" button only when payments are actually
   * possible — no broken redirects.
   */
  isConfigured(): boolean;

  createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult>;
  refund(input: RefundInput): Promise<RefundResult>;
  /**
   * Verifies webhook signature (provider-specific) and translates the
   * raw event into our normalized shape. Throws if the signature is
   * invalid — controllers respond 400.
   */
  handleWebhook(payload: unknown, signature?: string): Promise<WebhookEvent>;
}

export class PaymentNotConfiguredError extends Error {
  constructor(provider: string) {
    super(
      `Payment provider "${provider}" is not configured. Set the corresponding *_SECRET_KEY env to enable real checkouts.`,
    );
    this.name = "PaymentNotConfiguredError";
  }
}
