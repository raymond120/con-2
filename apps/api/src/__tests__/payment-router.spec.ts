import type { ConfigService } from "@nestjs/config";
import { PaymentRouter } from "../payments/payment-router";
import { StripePaymentProvider } from "../payments/providers/stripe.provider";
import { SkipCashPaymentProvider } from "../payments/providers/skipcash.provider";
import type { PaymentProvider } from "../payments/payment-provider.interface";

function cfg(pairs: Record<string, string | undefined>): ConfigService {
  return { get: (k: string) => pairs[k] } as unknown as ConfigService;
}

function fakeMock(): PaymentProvider {
  return {
    id: "mock",
    label: "mock",
    isConfigured: () => false,
    createCheckout: async () => {
      throw new Error("unused");
    },
    refund: async () => {
      throw new Error("unused");
    },
    handleWebhook: async () => ({ providerRef: "", status: "pending" as const }),
  };
}

describe("PaymentRouter", () => {
  it("active() is null when stripe is selected but not configured", () => {
    const config = cfg({
      PAYMENT_PROVIDER: "stripe",
      STRIPE_SECRET_KEY: "",
      NODE_ENV: "test",
    });
    const router = new PaymentRouter(
      config,
      fakeMock() as any,
      new StripePaymentProvider(config),
      new SkipCashPaymentProvider(config),
    );
    expect(router.active()).toBeNull();
  });

  it("byId throws for unknown provider", () => {
    const config = cfg({ PAYMENT_PROVIDER: "mock", NODE_ENV: "test" });
    const router = new PaymentRouter(
      config,
      fakeMock() as any,
      new StripePaymentProvider(config),
      new SkipCashPaymentProvider(config),
    );
    expect(() => router.byId("nope")).toThrow(/Unknown payment provider/);
  });
});
