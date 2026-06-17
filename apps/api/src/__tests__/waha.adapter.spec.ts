import crypto from "crypto";
import type { ConfigService } from "@nestjs/config";
import { WahaWhatsAppAdapter } from "../whatsapp/adapters/waha.adapter";

function cfg(values: Record<string, string | undefined>): ConfigService {
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}

describe("WahaWhatsAppAdapter webhook signature", () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const body = Buffer.from(JSON.stringify({ event: "message" }));

  afterEach(() => {
    process.env.NODE_ENV = previousNodeEnv;
  });

  it("rejects production webhooks when WAHA_HMAC_SECRET is missing", () => {
    process.env.NODE_ENV = "production";
    const adapter = new WahaWhatsAppAdapter(cfg({ WAHA_HMAC_SECRET: "" }));
    expect(adapter.verifyWebhookSignature(body, {})).toBe(false);
  });

  it("rejects production webhooks when signature is missing", () => {
    process.env.NODE_ENV = "production";
    const adapter = new WahaWhatsAppAdapter(cfg({ WAHA_HMAC_SECRET: "secret" }));
    expect(adapter.verifyWebhookSignature(body, {})).toBe(false);
  });

  it("rejects invalid signatures", () => {
    process.env.NODE_ENV = "production";
    const adapter = new WahaWhatsAppAdapter(cfg({ WAHA_HMAC_SECRET: "secret" }));
    expect(adapter.verifyWebhookSignature(body, { "x-webhook-hmac": "00" })).toBe(false);
  });

  it("accepts valid signatures", () => {
    process.env.NODE_ENV = "production";
    const secret = "secret";
    const signature = crypto.createHmac("sha512", secret).update(body).digest("hex");
    const adapter = new WahaWhatsAppAdapter(cfg({ WAHA_HMAC_SECRET: secret }));
    expect(adapter.verifyWebhookSignature(body, { "x-webhook-hmac": signature })).toBe(true);
  });

  it("keeps unsigned local development webhooks intentionally allowed", () => {
    process.env.NODE_ENV = "development";
    const adapter = new WahaWhatsAppAdapter(cfg({ WAHA_HMAC_SECRET: "" }));
    expect(adapter.verifyWebhookSignature(body, {})).toBe(true);
  });
});
