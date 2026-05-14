import { z } from "zod";
import { SERVICE_CODES } from "../service-catalog";

// Output of the cheap, fast Router prompt (Claude Haiku).

export const aiRouterResponse = z.object({
  service_type: z.union([
    z.enum(SERVICE_CODES as [string, ...string[]]),
    z.literal("smalltalk"),
    z.literal("out_of_scope"),
    z.literal("unknown"),
  ]),
  confidence: z.number().min(0).max(1),
  language: z.enum(["ar", "en", "mixed"]),
  vip_signal: z.boolean().default(false),
  urgency: z.enum(["low", "normal", "high", "emergency"]),
  reasoning: z.string().max(500).default(""),
});
export type AiRouterResponse = z.infer<typeof aiRouterResponse>;

export function parseAiRouter(raw: string): {
  ok: true;
  data: AiRouterResponse;
} | { ok: false; error: string } {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]+?)```/i);
  if (fence) text = fence[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first === -1 || last === -1) return { ok: false, error: "no JSON" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(first, last + 1));
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const r = aiRouterResponse.safeParse(parsed);
  if (!r.success) {
    return {
      ok: false,
      error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    };
  }
  return { ok: true, data: r.data };
}
