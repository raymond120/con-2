import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { nanoid } from "nanoid";
import type {
  InboundMessage,
  OutboundContent,
  SendResult,
  WhatsAppAdapter,
} from "../whatsapp.adapter";

/**
 * Local development adapter.
 * - Webhook signature is always considered valid in non-production.
 * - `send()` only logs and returns a synthesized id.
 * - `parseInbound()` accepts a simplified shape used by `scripts/simulate-wa.ts`:
 *     { from: "+974...", text: "...", id?: "..." }
 *   or the Cloud-API style payload (best-effort).
 */
export class MockWhatsAppAdapter implements WhatsAppAdapter {
  readonly providerName = "mock";
  private readonly log = new Logger(MockWhatsAppAdapter.name);

  constructor(private readonly config: ConfigService) {}

  verifyWebhookSignature(_rawBody: Buffer, _headers: any): boolean {
    return true;
  }

  parseInbound(payload: unknown): InboundMessage[] {
    const p = payload as any;
    if (p?.from && (p?.text || p?.body)) {
      return [
        {
          providerMessageId: String(p.id ?? `mock_${nanoid(10)}`),
          fromPhoneE164: String(p.from),
          toPhoneNumberId: String(p.toPhoneNumberId ?? "mock-phone"),
          receivedAt: new Date(),
          kind: "text",
          text: String(p.text ?? p.body),
          raw: p,
          contactName: p.contactName ?? null,
        },
      ];
    }
    // Fall back to Cloud-API-style payload (best effort).
    const out: InboundMessage[] = [];
    for (const entry of p?.entry ?? []) {
      for (const change of entry?.changes ?? []) {
        for (const m of change?.value?.messages ?? []) {
          out.push({
            providerMessageId: String(m.id),
            fromPhoneE164: "+" + String(m.from),
            toPhoneNumberId: String(change?.value?.metadata?.phone_number_id ?? "mock"),
            receivedAt: new Date(Number(m.timestamp ?? Date.now() / 1000) * 1000),
            kind: (m.type as InboundMessage["kind"]) ?? "text",
            text: m.text?.body ?? null,
            raw: m,
          });
        }
      }
    }
    return out;
  }

  async send(toPhoneE164: string, content: OutboundContent): Promise<SendResult> {
    const id = `mock_out_${nanoid(10)}`;
    this.log.log(
      `[MOCK WhatsApp send] → ${toPhoneE164}: ${content.kind === "text" ? content.text : "[template]"}`,
    );
    return { providerMessageId: id };
  }

  async setTyping(_toPhoneE164: string, _on: boolean) {
    // no-op
  }

  async markRead(_providerMessageId: string) {
    // no-op
  }
}
