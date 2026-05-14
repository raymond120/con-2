export interface InboundMessage {
  providerMessageId: string;
  fromPhoneE164: string;
  /**
   * Provider-specific address to reply to. For WAHA this is the original chat
   * id (e.g. `97455500001@c.us` or `123456789012345@lid`). Cloud API simply
   * echoes the phone. Outbound MUST use this when present, because new
   * WhatsApp accounts deliver from `@lid` and replies sent to `@c.us` will
   * silently fail.
   */
  providerAddress?: string | null;
  toPhoneNumberId: string;
  receivedAt: Date;
  kind: "text" | "image" | "audio" | "document" | "location" | "sticker" | "reaction";
  text: string | null;
  mediaId?: string | null;
  mediaMime?: string | null;
  raw: unknown;
  contactName?: string | null;
  language?: "ar" | "en" | "mixed" | null;
}

export interface SendResult {
  providerMessageId: string;
}

export interface OutboundContent {
  kind: "text" | "template";
  text?: string;
  template?: { name: string; language: string; components?: unknown[] };
}

export interface WhatsAppAdapter {
  readonly providerName: string;
  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): boolean;
  parseInbound(payload: unknown): InboundMessage[];
  /**
   * `to` is either a phone in E.164 format (`+97455500001`) or a provider
   * address (e.g. `97455500001@c.us`, `123456789@lid`). The WAHA adapter
   * accepts both; the Cloud API adapter accepts only phones.
   */
  send(to: string, content: OutboundContent): Promise<SendResult>;
  setTyping(to: string, on: boolean): Promise<void>;
  markRead(providerMessageId: string): Promise<void>;
}

export const WHATSAPP_ADAPTER = Symbol("WHATSAPP_ADAPTER");
