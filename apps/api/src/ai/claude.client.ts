import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Anthropic from "@anthropic-ai/sdk";
import type { LlmClient, LlmCallInput, LlmCallOutput } from "./llm.client";

// Re-export under legacy names so any existing imports keep compiling.
export type ClaudeCallInput = LlmCallInput;
export type ClaudeCallOutput = LlmCallOutput;

const PRICE_USD_PER_MTOK: Record<string, { input: number; output: number }> = {
  "claude-haiku-4-5": { input: 1.0, output: 5.0 },
  "claude-sonnet-4-5": { input: 3.0, output: 15.0 },
};

/**
 * Thin wrapper around Anthropic SDK. Includes:
 *  - Mock mode when API key is missing (returns deterministic stubs).
 *  - Cost estimation.
 *  - Latency capture.
 */
@Injectable()
export class ClaudeClient implements LlmClient {
  private readonly log = new Logger(ClaudeClient.name);
  private readonly client: Anthropic | null;
  private readonly defaultMaxTokens: number;
  private readonly defaultTimeoutMs: number;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>("ANTHROPIC_API_KEY");
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
    this.defaultMaxTokens = Number(this.config.get("ANTHROPIC_MAX_TOKENS") ?? 2048);
    this.defaultTimeoutMs = Number(this.config.get("ANTHROPIC_TIMEOUT_MS") ?? 20000);

    if (!this.client) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("[FATAL] ANTHROPIC_API_KEY is required in production.");
      }
      this.log.warn(
        "[DEV] ANTHROPIC_API_KEY not set — Claude client running in MOCK mode. Replies will be canned.",
      );
    }
  }

  isMock() {
    return this.client === null;
  }

  async call(input: ClaudeCallInput): Promise<ClaudeCallOutput> {
    const start = Date.now();
    if (!this.client) return this.mock(input, start);

    const res = await this.client.messages.create(
      {
        model: input.model,
        max_tokens: input.maxTokens ?? this.defaultMaxTokens,
        temperature: input.temperature ?? 0.4,
        system: input.system,
        messages: input.messages.map((m) => ({ role: m.role, content: m.content })),
      },
      { timeout: input.timeoutMs ?? this.defaultTimeoutMs },
    );

    const latencyMs = Date.now() - start;
    const text = res.content
      .filter((c): c is { type: "text"; text: string } => c.type === "text")
      .map((c) => c.text)
      .join("\n")
      .trim();

    const inputTokens = res.usage?.input_tokens ?? 0;
    const outputTokens = res.usage?.output_tokens ?? 0;
    const cost = this.estimateCost(input.model, inputTokens, outputTokens);

    return {
      text,
      inputTokens,
      outputTokens,
      latencyMs,
      model: input.model,
      costUsd: cost,
      rawStopReason: res.stop_reason ?? null,
    };
  }

  private estimateCost(model: string, inTok: number, outTok: number): number | null {
    const price = PRICE_USD_PER_MTOK[model];
    if (!price) return null;
    return (price.input * inTok + price.output * outTok) / 1_000_000;
  }

  // Deterministic mock for local dev / shadow mode without Anthropic credentials.
  private mock(input: ClaudeCallInput, start: number): ClaudeCallOutput {
    const last = input.messages[input.messages.length - 1]?.content ?? "";
    const isRouter = input.system.includes("fast classifier");
    const isSummarizer = input.system.includes("compress an ongoing concierge conversation");

    let text: string;
    if (isRouter) {
      text = JSON.stringify({
        service_type: "luxury_car_rental",
        confidence: 0.65,
        language: /[\u0600-\u06FF]/.test(last) ? "ar" : "en",
        vip_signal: false,
        urgency: "normal",
        reasoning: "mock router response",
      });
    } else if (isSummarizer) {
      text = JSON.stringify({
        summary: "Customer is exploring a service request; conversation is in early discovery.",
        open_questions: ["dates", "exact preference"],
        confirmed_facts: [],
        service_focus: "unknown",
        language: /[\u0600-\u06FF]/.test(last) ? "ar" : "en",
      });
    } else {
      const isAr = /[\u0600-\u06FF]/.test(last);
      // Service mock uses consistent code so tickets actually draft
      text = JSON.stringify({
        response_to_customer: isAr
          ? "أبشر، خلني آخذ تفاصيل سريعة عشان أرتب لك أحسن خيار. متى التاريخ المتوقع؟"
          : "Of course — let me take a few quick details so I can arrange the best option. Could you share your preferred date?",
        service_type: "luxury_car_rental",
        status: "gathering_info",
        confidence: 0.65,
        extracted_data: { car_category: "luxury" },
        missing_fields: ["date", "pickup_location"],
        internal_note: "[MOCK] Claude API key not configured — stub response.",
        next_action: "ask_more",
        language_detected: isAr ? "ar" : "en",
        customer_signals: { sentiment: "neutral", vip_signal: false, urgency: "normal" },
        prompt_version: "mock",
      });
    }
    return {
      text,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: Date.now() - start,
      model: input.model,
      costUsd: 0,
      rawStopReason: "mock",
    };
  }
}
