import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../prisma/prisma.service";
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
 * Local-only payment simulator. Used in dev so the rest of the system
 * (state-machine, notifications, supplier dispatch) can be exercised
 * end-to-end without real card processing.
 *
 * Hard-locked OFF in production: `isConfigured()` returns false there
 * regardless of env, and `createCheckout` throws.
 */
@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  readonly id = "mock";
  readonly label = "Mock (dev only)";
  private readonly log = new Logger(MockPaymentProvider.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  isConfigured(): boolean {
    return this.config.get<string>("NODE_ENV") !== "production";
  }

  async createCheckout(input: CreateCheckoutInput): Promise<CreateCheckoutResult> {
    if (!this.isConfigured()) throw new PaymentNotConfiguredError(this.id);
    const ref = `mock_${Date.now().toString(36)}`;
    const origin =
      this.config.get<string>("PUBLIC_WEB_ORIGIN") ?? "http://localhost:3001";
    const redirectUrl = `${origin}/account/${input.ticketId}?mockCheckout=${ref}`;
    this.log.log(
      `Mock checkout created ticket=${input.ticketId} amount=${input.amountQar} ref=${ref}`,
    );
    return { providerRef: ref, redirectUrl };
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    return { providerRef: `mock_refund_${input.transactionId}` };
  }

  async handleWebhook(payload: unknown): Promise<WebhookEvent> {
    const body = payload as { providerRef?: string; status?: WebhookEvent["status"] };
    if (!body?.providerRef) throw new Error("mock webhook missing providerRef");
    return {
      providerRef: body.providerRef,
      status: body.status ?? "succeeded",
      rawEvent: payload,
    };
  }
}
