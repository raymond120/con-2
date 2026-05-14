import { z } from "zod";
import { SERVICE_CODES } from "../service-catalog";

// The single JSON contract every service prompt must obey.
// See docs/AI_ARCHITECTURE.md §2 for rationale.

export const aiResponseStatus = z.enum([
  "gathering_info",
  "ready_to_dispatch",
  "needs_human",
  "smalltalk",
  "out_of_scope",
]);
export type AiResponseStatus = z.infer<typeof aiResponseStatus>;

export const aiNextAction = z.enum([
  "ask_more",
  "dispatch",
  "escalate",
  "wait_customer",
  "close",
]);
export type AiNextAction = z.infer<typeof aiNextAction>;

export const aiServiceCode = z.union([
  z.enum(SERVICE_CODES as [string, ...string[]]),
  z.literal("unknown"),
  z.literal("smalltalk"),
  z.literal("out_of_scope"),
]);
export type AiServiceCode = z.infer<typeof aiServiceCode>;

export const aiLanguage = z.enum(["ar", "en", "mixed"]);

export const aiCustomerSignals = z.object({
  sentiment: z.enum(["positive", "neutral", "frustrated", "angry"]),
  vip_signal: z.boolean(),
  urgency: z.enum(["low", "normal", "high", "emergency"]),
});
export type AiCustomerSignals = z.infer<typeof aiCustomerSignals>;

export const aiServiceResponse = z.object({
  response_to_customer: z.string().min(1).max(2000),
  service_type: aiServiceCode,
  status: aiResponseStatus,
  confidence: z.number().min(0).max(1),
  extracted_data: z.record(z.unknown()).default({}),
  missing_fields: z.array(z.string()).default([]),
  internal_note: z.string().max(2000).default(""),
  next_action: aiNextAction,
  language_detected: aiLanguage,
  customer_signals: aiCustomerSignals,
  prompt_version: z.string().default(""),
});
export type AiServiceResponse = z.infer<typeof aiServiceResponse>;

// Defensive parser — accepts both pure JSON and JSON inside a code fence.
export function parseAiResponse(raw: string): {
  ok: true;
  data: AiServiceResponse;
} | { ok: false; error: string } {
  if (!raw || typeof raw !== "string") {
    return { ok: false, error: "empty response" };
  }

  let text = raw.trim();

  // Strip ```json ... ``` fences if Claude wrapped them.
  const fence = text.match(/```(?:json)?\s*([\s\S]+?)```/i);
  if (fence) text = fence[1].trim();

  // Locate first { and last } in case of stray prose.
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) {
    return { ok: false, error: "no JSON object found" };
  }
  const sliced = text.slice(first, last + 1);

  let parsed: unknown;
  try {
    parsed = JSON.parse(sliced);
  } catch (err) {
    return { ok: false, error: `JSON parse error: ${(err as Error).message}` };
  }

  const result = aiServiceResponse.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      error: result.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
    };
  }
  return { ok: true, data: result.data };
}
