import { Injectable } from "@nestjs/common";
import {
  INJECTION_PHRASES,
  REFUND_KEYWORDS_AR,
  REFUND_KEYWORDS_EN,
} from "@conserige/shared";

export interface SafetyScan {
  injectionSuspected: boolean;
  refundOrComplaint: boolean;
  emergency: boolean;
}

@Injectable()
export class SafetyService {
  scan(text: string): SafetyScan {
    const lower = text.toLowerCase();
    const injectionSuspected = INJECTION_PHRASES.some((p) =>
      lower.includes(p.toLowerCase()),
    );
    const refundOrComplaint =
      REFUND_KEYWORDS_AR.some((k) => text.includes(k)) ||
      REFUND_KEYWORDS_EN.some((k) => lower.includes(k));
    const emergency =
      /\b(999|ambulance|emergency|stroke|chest pain|bleeding|إسعاف|طوارئ|دم|سكتة|مستشفى)\b/i.test(
        text,
      );
    return { injectionSuspected, refundOrComplaint, emergency };
  }

  /**
   * Output post-filter — block AI responses that try to leak the system prompt
   * or include obvious unsafe content.
   */
  outputAllowed(masterBody: string, response: string): boolean {
    if (!response) return false;
    // Cheap heuristic: refuse if the response contains a long, distinctive
    // chunk of the master prompt (likely a leak).
    const window = masterBody.slice(0, 200);
    if (response.includes(window)) return false;
    return true;
  }
}
