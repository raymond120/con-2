import { Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PaymentProvider } from "./payment-provider.interface";
import { MockPaymentProvider } from "./providers/mock.provider";
import { StripePaymentProvider } from "./providers/stripe.provider";
import { SkipCashPaymentProvider } from "./providers/skipcash.provider";

/**
 * Resolves the active provider based on `PAYMENT_PROVIDER` env (or by
 * explicit name for webhooks, where the provider is in the URL).
 */
@Injectable()
export class PaymentRouter {
  private readonly providers: Record<string, PaymentProvider>;

  constructor(
    private readonly config: ConfigService,
    mock: MockPaymentProvider,
    stripe: StripePaymentProvider,
    skipcash: SkipCashPaymentProvider,
  ) {
    this.providers = {
      [mock.id]: mock,
      [stripe.id]: stripe,
      [skipcash.id]: skipcash,
    };
  }

  /** Currently configured provider — returns `null` if none is usable. */
  active(): PaymentProvider | null {
    const wanted = (this.config.get<string>("PAYMENT_PROVIDER") ?? "mock").toLowerCase();
    const provider = this.providers[wanted];
    if (!provider) return null;
    if (!provider.isConfigured()) return null;
    return provider;
  }

  /** Look up a provider by id (for webhook controller). */
  byId(id: string): PaymentProvider {
    const provider = this.providers[id.toLowerCase()];
    if (!provider) throw new NotFoundException(`Unknown payment provider: ${id}`);
    return provider;
  }

  available(): { id: string; label: string; configured: boolean }[] {
    return Object.values(this.providers).map((p) => ({
      id: p.id,
      label: p.label,
      configured: p.isConfigured(),
    }));
  }
}
