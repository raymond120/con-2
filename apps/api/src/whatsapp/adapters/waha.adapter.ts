import * as crypto from "crypto";
import axios, { type AxiosInstance } from "axios";
import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type {
  InboundMessage,
  OutboundContent,
  SendResult,
  WhatsAppAdapter,
} from "../whatsapp.adapter";

/**
 * WAHA (WhatsApp HTTP API) adapter.
 * Reference: https://waha.devlike.pro
 *
 * WAHA is a self-hosted Docker container that exposes a clean HTTP API on top
 * of WhatsApp. You scan a QR code once with your phone (e.g. +97472072367) and
 * it then relays messages to/from your API. No Meta account, no BSP fees.
 *
 * Trade-off vs the official Cloud API: it uses unofficial WhatsApp Web
 * internals, so the number can theoretically be banned by Meta if the volume
 * looks spammy. For demos / pilots / low-volume production it works very well.
 *
 * Env:
 *   WAHA_BASE_URL    e.g. http://localhost:3030 (or http://waha:3000 inside Docker net)
 *   WAHA_SESSION     session name, default "default"
 *   WAHA_API_KEY     optional bearer token (set WHATSAPP_API_KEY in WAHA container)
 *   WAHA_HMAC_SECRET optional HMAC-SHA512 secret for webhook signing
 */
export class WahaWhatsAppAdapter implements WhatsAppAdapter {
  readonly providerName = "waha";
  private readonly log = new Logger(WahaWhatsAppAdapter.name);
  private readonly http: AxiosInstance;
  private readonly session: string;

  constructor(private readonly config: ConfigService) {
    const baseURL = config.get<string>("WAHA_BASE_URL") ?? "http://localhost:3030";
    const apiKey = config.get<string>("WAHA_API_KEY");
    this.session = config.get<string>("WAHA_SESSION") ?? "default";
    this.http = axios.create({
      baseURL,
      timeout: 15_000,
      headers: apiKey ? { "X-Api-Key": apiKey } : undefined,
    });
  }

  verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): boolean {
    const secret = this.config.get<string>("WAHA_HMAC_SECRET");
    if (!secret) {
      if (process.env.NODE_ENV === "production") {
        this.log.error("WAHA_HMAC_SECRET is required in production; rejecting webhook");
        return false;
      }
      return true;
    }
    const sig = (headers["x-webhook-hmac"] as string) ?? "";
    if (!sig) return false;
    const expected = crypto.createHmac("sha512", secret).update(rawBody).digest("hex");
    try {
      const received = Buffer.from(sig, "hex");
      const expectedBuffer = Buffer.from(expected, "hex");
      if (received.length !== expectedBuffer.length) return false;
      return crypto.timingSafeEqual(received, expectedBuffer);
    } catch {
      return false;
    }
  }

  /**
   * WAHA inbound payload (event=message):
   * {
   *   event: "message",
   *   session: "default",
   *   payload: {
   *     id: "false_97455500001@c.us_3EB0...",
   *     timestamp: 1700000000,        // seconds
   *     from: "97455500001@c.us",
   *     fromMe: false,
   *     to: "97472072367@c.us",
   *     body: "Hello",
   *     hasMedia: false,
   *     _data: { ... raw upstream }
   *   }
   * }
   */
  parseInbound(payload: unknown): InboundMessage[] {
    const root = payload as any;
    if (!root || root.event !== "message") return [];
    const p = root.payload;
    if (!p || p.fromMe) return []; // ignore our own outbound echoes

    const fromRaw = String(p.from ?? "");
    if (!fromRaw) return [];

    // Provider address is the exact chat id WAHA wants for replies, including
    // the @suffix (@c.us, @lid, @s.whatsapp.net). We MUST round-trip this for
    // LID-only contacts; their numeric portion is NOT a phone.
    const providerAddress = fromRaw;

    // Best-effort phone derivation. For @c.us / @s.whatsapp.net the numeric
    // portion IS an E.164 phone (without +). For @lid it's just the LID;
    // we still capture it so the customer record has a stable identity, but
    // outbound MUST go via providerAddress, not toChatId(phone).
    const phone = this.toCustomerKey(fromRaw, p);
    if (!phone) return [];

    const kind = this.mapKind(String(p.type ?? "text"));
    const text = typeof p.body === "string" && p.body.length > 0 ? p.body : null;

    return [
      {
        providerMessageId: String(p.id),
        fromPhoneE164: phone,
        providerAddress,
        toPhoneNumberId: String(p.to ?? this.session),
        receivedAt: new Date(Number(p.timestamp ?? Date.now() / 1000) * 1000),
        kind,
        text,
        mediaId: p?.media?.id ?? null,
        mediaMime: p?.media?.mimetype ?? null,
        raw: p,
        contactName: p?._data?.notifyName ?? p?.notifyName ?? null,
      },
    ];
  }

  async send(to: string, content: OutboundContent): Promise<SendResult> {
    const chatId = this.toChatId(to);
    const text =
      content.kind === "template" ? this.renderTemplate(content.template) : content.text ?? "";
    const res = await this.http.post("/api/sendText", {
      session: this.session,
      chatId,
      text,
    });
    return { providerMessageId: this.extractMessageId(res.data, chatId) };
  }

  /**
   * Pulls a stable provider id from a WAHA sendText response. Different WAHA
   * engines (NOWEB / WEBJS / GOWS) and recipient types (LID, group) shape the
   * response slightly differently, so we probe a few common locations and
   * fall back to a synthetic id derived from the chat + timestamp. Returning
   * `""` would collide on the unique constraint as soon as a second send
   * landed without an id, so we never do that.
   */
  private extractMessageId(data: any, chatId: string): string {
    const candidate =
      data?.id?._serialized ??
      data?.id?.id ??
      data?._data?.id?._serialized ??
      (typeof data?.id === "string" ? data.id : null) ??
      data?.messageId ??
      data?.key?.id ??
      null;
    if (candidate && typeof candidate === "string" && candidate.length > 0) {
      return candidate;
    }
    this.log.warn(
      `WAHA sendText returned no message id for ${chatId}; falling back to synthetic id`,
    );
    return `waha-noid-${chatId}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  }

  async setTyping(to: string, on: boolean): Promise<void> {
    const chatId = this.toChatId(to);
    const path = on ? "/api/startTyping" : "/api/stopTyping";
    try {
      await this.http.post(path, { session: this.session, chatId });
    } catch (err) {
      this.log.debug(`setTyping(${on}) failed: ${(err as Error).message}`);
    }
  }

  async markRead(providerMessageId: string): Promise<void> {
    // WAHA needs the chat id to mark seen; the providerMessageId encodes it as
    // "false_<chatId>_<hash>". Best-effort extract.
    const match = /^[^_]+_([^_]+)_/.exec(providerMessageId);
    const chatId = match?.[1];
    if (!chatId) return;
    try {
      await this.http.post("/api/sendSeen", {
        session: this.session,
        chatId,
        messageId: providerMessageId,
      });
    } catch (err) {
      this.log.debug(`markRead failed: ${(err as Error).message}`);
    }
  }

  // ── helpers ────────────────────────────────────────────────────────

  /**
   * Produce a stable per-customer key from a WAHA chat id.
   * - `<phone>@c.us` / `<phone>@s.whatsapp.net` → `+<phone>`
   * - `<lid>@lid`                               → `wa:lid:<lid>`
   *
   * The "wa:lid:" prefix keeps the value distinguishable from a real phone
   * everywhere downstream while still passing schema validation (the
   * Customer.phoneE164 column is just a string).
   */
  private toCustomerKey(waId: string, payload?: any): string | null {
    const [num, suffix] = waId.split("@");
    if (!num || !/^\d{6,20}$/.test(num)) return null;
    if (suffix === "c.us" || suffix === "s.whatsapp.net") {
      return "+" + num;
    }
    if (suffix === "lid") {
      // If WAHA happened to surface the actual phone number alongside the LID
      // (it sometimes does for known contacts), prefer that.
      const realPn =
        payload?._data?.lidUserPn ??
        payload?._data?.userPn ??
        payload?.lidUserPn ??
        null;
      if (typeof realPn === "string") {
        const m = /^(\d{6,15})/.exec(realPn);
        if (m) return "+" + m[1];
      }
      return `wa:lid:${num}`;
    }
    // Unknown suffix: be conservative and only accept it as a phone if it
    // looks like one (length-wise). Otherwise reject.
    return num.length >= 6 && num.length <= 15 ? "+" + num : null;
  }

  /**
   * Coerce a destination into the WAHA chat-id format. Accepts either an
   * already-formed chat id (with @suffix) or an E.164 phone.
   */
  private toChatId(dest: string): string {
    if (dest.includes("@")) return dest; // already a chat id (@c.us / @lid / etc.)
    if (dest.startsWith("wa:lid:")) {
      return `${dest.slice("wa:lid:".length)}@lid`;
    }
    return `${dest.replace(/^\+/, "")}@c.us`;
  }

  private mapKind(t: string): InboundMessage["kind"] {
    switch (t) {
      case "image":
      case "audio":
      case "document":
      case "location":
      case "sticker":
      case "reaction":
        return t;
      default:
        return "text";
    }
  }

  private renderTemplate(t: { name: string; language: string; components?: unknown[] } | undefined): string {
    if (!t) return "";
    const params: string[] = [];
    for (const c of (t.components ?? []) as any[]) {
      for (const p of c?.parameters ?? []) {
        if (typeof p?.text === "string") params.push(p.text);
      }
    }
    return params.length ? `${t.name}: ${params.join(" | ")}` : t.name;
  }
}
