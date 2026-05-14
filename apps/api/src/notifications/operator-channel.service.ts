import { Injectable, Inject, Logger } from "@nestjs/common";
import { WHATSAPP_ADAPTER, type WhatsAppAdapter } from "../whatsapp/whatsapp.adapter";

export interface BilingualText {
  en: string;
  ar: string;
}

/**
 * Delivers operator-facing messages (password-reset links, invite links,
 * high-priority alerts) via WhatsApp text.
 *
 * Falls back to a dev-mode console log when the operator has no registered
 * phone number — production leaves a warning in logs but never throws.
 */
@Injectable()
export class OperatorChannelService {
  private readonly log = new Logger(OperatorChannelService.name);

  constructor(
    @Inject(WHATSAPP_ADAPTER) private readonly whatsapp: WhatsAppAdapter,
  ) {}

  /**
   * Send to an operator object that carries language preference and phone.
   * Silently no-ops in production when phoneE164 is absent.
   */
  async sendToOperator(
    operator: { phoneE164?: string | null; language?: string | null },
    body: BilingualText,
  ): Promise<void> {
    const text = operator.language === "ar" ? body.ar : body.en;
    await this.sendToPhone(operator.phoneE164 ?? null, text);
  }

  /**
   * Send to a bare E.164 phone string (useful for invite flows where the
   * operator row doesn't exist yet).
   */
  async sendToPhone(
    phoneE164: string | null | undefined,
    text: string,
  ): Promise<void> {
    if (!phoneE164) {
      if (process.env.NODE_ENV !== "production") {
        this.log.warn(`[DEV] no operator phone — would have sent via WhatsApp: ${text}`);
      } else {
        this.log.warn("Operator has no WhatsApp phone registered; skipping delivery.");
      }
      return;
    }

    try {
      await this.whatsapp.send(phoneE164, { kind: "text", text });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.log.error(`WhatsApp delivery failed to ${phoneE164}: ${msg}`);
      // Delivery failure must never propagate — the caller's primary action
      // (creating the reset token, recording the invite) has already succeeded.
    }
  }
}
