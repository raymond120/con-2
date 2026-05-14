import * as crypto from "crypto";
import axios from "axios";
import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type {
  InboundMessage,
  OutboundContent,
  SendResult,
  WhatsAppAdapter,
} from "../whatsapp.adapter";

/**
 * WhatsApp Cloud API adapter (Meta Graph API).
 * Reference: https://developers.facebook.com/docs/whatsapp/cloud-api
 */
export class CloudWhatsAppAdapter implements WhatsAppAdapter {
  readonly providerName = "cloud";
  private readonly log = new Logger(CloudWhatsAppAdapter.name);

  constructor(private readonly config: ConfigService) {}

  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): boolean {
    const sig = (headers["x-hub-signature-256"] as string) ?? "";
    const secret = this.config.get<string>("WHATSAPP_APP_SECRET");
    if (!secret) {
      this.log.warn("WHATSAPP_APP_SECRET not set; skipping signature verification (DEV ONLY)");
      return process.env.NODE_ENV !== "production";
    }
    const expected =
      "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    try {
      return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  parseInbound(payload: unknown): InboundMessage[] {
    const out: InboundMessage[] = [];
    const root = payload as any;
    const entries = root?.entry ?? [];
    for (const entry of entries) {
      for (const change of entry?.changes ?? []) {
        const value = change?.value;
        if (!value) continue;
        const phoneNumberId = String(value.metadata?.phone_number_id ?? "");
        const contacts: Record<string, string | undefined> = {};
        for (const c of value.contacts ?? []) {
          contacts[c.wa_id] = c.profile?.name;
        }
        for (const m of value.messages ?? []) {
          const fromE164 = "+" + String(m.from);
          const kind = m.type as InboundMessage["kind"];
          const baseText: string | null =
            kind === "text" ? m.text?.body ?? null : kind === "audio" ? "[audio]" : null;
          out.push({
            providerMessageId: String(m.id),
            fromPhoneE164: fromE164,
            toPhoneNumberId: phoneNumberId,
            receivedAt: new Date(Number(m.timestamp) * 1000),
            kind,
            text: baseText,
            mediaId: m[m.type]?.id ?? null,
            mediaMime: m[m.type]?.mime_type ?? null,
            raw: m,
            contactName: contacts[m.from] ?? null,
          });
        }
      }
    }
    return out;
  }

  async send(toPhoneE164: string, content: OutboundContent): Promise<SendResult> {
    const phoneNumberId = this.config.getOrThrow<string>("WHATSAPP_PHONE_NUMBER_ID");
    const token = this.config.getOrThrow<string>("WHATSAPP_ACCESS_TOKEN");
    const version = this.config.get<string>("WHATSAPP_GRAPH_VERSION") ?? "v20.0";
    const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;

    const body =
      content.kind === "template"
        ? {
            messaging_product: "whatsapp",
            to: toPhoneE164.replace(/^\+/, ""),
            type: "template",
            template: content.template,
          }
        : {
            messaging_product: "whatsapp",
            to: toPhoneE164.replace(/^\+/, ""),
            type: "text",
            text: { body: content.text ?? "" },
          };

    const res = await axios.post(url, body, {
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      timeout: 15_000,
    });
    const id = res.data?.messages?.[0]?.id;
    return { providerMessageId: String(id) };
  }

  async setTyping(_toPhoneE164: string, _on: boolean): Promise<void> {
    // Cloud API typing indicators piggy-back on read receipts — supported via
    // POST /messages with {status: "read"}; we simply mark the latest message
    // as read in the inbound processor, so this is a no-op here.
  }

  async markRead(providerMessageId: string): Promise<void> {
    const phoneNumberId = this.config.getOrThrow<string>("WHATSAPP_PHONE_NUMBER_ID");
    const token = this.config.getOrThrow<string>("WHATSAPP_ACCESS_TOKEN");
    const version = this.config.get<string>("WHATSAPP_GRAPH_VERSION") ?? "v20.0";
    await axios.post(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
      { messaging_product: "whatsapp", status: "read", message_id: providerMessageId },
      { headers: { Authorization: `Bearer ${token}` }, timeout: 10_000 },
    );
  }
}
