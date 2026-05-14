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
 * SkipCash (Qatar-local PSP) adapter — STUB. Same shape as Stripe;
 * flipped on by setting `PAYMENT_PROVIDER=skipcash` together with
 * `SKIPCASH_API_KEY` and `SKIPCASH_KEY_ID`.
 */
@Injectable()
export class SkipCashPaymentProvider implements PaymentProvider {
  readonly id = "skipcash";
  readonly label = "SkipCash";
  private readonly log = new Logger(SkipCashPaymentProvider.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.get<string>("SKIPCASH_API_KEY") &&
        this.config.get<string>("SKIPCASH_KEY_ID"),
    );
  }

  async createCheckout(_input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    if (!this.isConfigured()) throw new PaymentNotConfiguredError(this.id);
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
