import { env } from "../env";

/**
 * Build a `https://wa.me/...` deep link to the configured concierge phone.
 * The number is normalised to digits only (`wa.me` rejects `+` and spaces).
 */
export function whatsappDeepLink(message?: string): string {
  const phone = env.WHATSAPP_PHONE.replace(/[^\d]/g, "");
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${phone}${text}`;
}
