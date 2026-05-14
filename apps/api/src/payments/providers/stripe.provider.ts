import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  PaymentNotConfiguredError,
  type CreateCheckoutInput,
  type CreateCheckoutResult,
  type PaymentProvider,
  type RefundInput,
  type RefundResult,
  type WebhookEvent,
} from "../payment-provider.interface";

/**
 * Stripe adapter — STUB. The shape is in place so we can flip a single
 * env var (`PAYMENT_PROVIDER=stripe`) to flip on real Stripe Checkout
 * once the live keys are in place. Until then `isConfigured()` returns
 * false and operators see an "unavailable" state instead of a broken
 * redirect.
 */
@Injectable()
export class StripePaymentProvider implements PaymentProvider {
  readonly id = "stripe";
  readonly label = "Stripe";
  private readonly log = new Logger(StripePaymentProvider.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.config.get<string>("STRIPE_SECRET_KEY"));
  }

  async createCheckout(_input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    if (!this.isConfigured()) throw new PaymentNotConfiguredError(this.id);
    // Real implementation: create Checkout Session, return its URL.
    // Left as a stub on purpose — real keys → real money.
    throw new PaymentNotConfiguredError(this.id);
  }

  async refund(_input: RefundInput): Promise<RefundResult> {
    if (!this.isConfigured()) throw new PaymentNotConfiguredError(this.id);
    throw new PaymentNotConfiguredError(this.id);
  }

  async handleWebhook(_payload: unknown, _signature?: string): Promise<WebhookEvent> {
    if (!this.isConfigured()) throw new PaymentNotConfiguredError(this.id);
    throw new PaymentNotConfiguredError(this.id);
  }
}
