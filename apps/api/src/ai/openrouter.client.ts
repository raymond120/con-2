import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { LlmClient, LlmCallInput, LlmCallOutput } from "./llm.client";

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

/**
 * OpenRouter adapter — provider-neutral LLM access via OpenAI-compatible API.
 * Supports every model available on OpenRouter (GPT-4o, Claude, Gemini,
 * DeepSeek, Llama, etc.) via a single env-var change.
 *
 * Message translation: Anthropic-style {system, messages} → OpenAI messages array
 * (system role prepended). JSON-mode flag maps to response_format: json_object.
 *
 * Cost: OpenRouter returns per-request cost in response body as
 * `usage.cost` (USD). When absent, falls back to null.
 */
export class OpenRouterClient implements LlmClient {
  private readonly log = new Logger(OpenRouterClient.name);
  private readonly apiKey: string | null;
  private readonly referer: string;
  private readonly appTitle: string;
  private readonly defaultMaxTokens: number;
  private readonly defaultTimeoutMs: number;

  constructor(private readonly config: ConfigService) {
    this.apiKey = config.get<string>("OPENROUTER_API_KEY") || null;
    this.referer = config.get<string>("OPENROUTER_HTTP_REFERER") ?? "https://conserige.qa";
    this.appTitle = config.get<string>("OPENROUTER_APP_TITLE") ?? "Conserige";
    this.defaultMaxTokens = Number(config.get("LLM_MAX_TOKENS") ?? 2048);
    this.defaultTimeoutMs = Number(config.get("LLM_TIMEOUT_MS") ?? 20_000);

    if (!this.apiKey) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("[FATAL] OPENROUTER_API_KEY is required in production (LLM_PROVIDER=openrouter).");
      }
      this.log.warn("[DEV] OPENROUTER_API_KEY not set — running in MOCK mode. AI replies will be canned.");
    }
  }

  isMock(): boolean {
    return this.apiKey === null;
  }

  async call(input: LlmCallInput): Promise<LlmCallOutput> {
    const start = Date.now();
    if (!this.apiKey) return this.mock(input, start);

    const controller = new AbortController();
    const timeoutMs = input.timeoutMs ?? this.defaultTimeoutMs;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const openaiMessages = this.toOpenAiMessages(input);

    const body: Record<string, unknown> = {
      model: input.model,
      messages: openaiMessages,
      max_tokens: input.maxTokens ?? this.defaultMaxTokens,
      temperature: input.temperature ?? 0.4,
    };

    if (input.responseFormat === "json") {
      body.response_format = { type: "json_object" };
    }

    let res!: Response;
    try {
      res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": this.referer,
          "X-Title": this.appTitle,
        },
        body: JSON.stringify(body),
      });
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "(no body)");
      // 402 = insufficient credits or max_tokens exceeds remaining budget.
      // Try once with a smaller token budget; OpenRouter's error message
      // tells us exactly how many tokens we *can* afford.
      if (res.status === 402) {
        const m = /can only afford (\d+)/.exec(errText);
        const allowed = m ? Math.max(128, Number(m[1]) - 64) : null;
        const requested = (body.max_tokens as number) ?? this.defaultMaxTokens;
        if (allowed && allowed < requested) {
          this.log.warn(
            `OpenRouter 402: retrying with max_tokens=${allowed} (was ${requested})`,
          );
          body.max_tokens = allowed;
          const retry = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${this.apiKey}`,
              "Content-Type": "application/json",
              "HTTP-Referer": this.referer,
              "X-Title": this.appTitle,
            },
            body: JSON.stringify(body),
          });
          if (retry.ok) {
            res = retry;
          } else {
            const t = await retry.text().catch(() => "(no body)");
            throw new Error(`OpenRouter ${retry.status} (after retry): ${t}`);
          }
        } else {
          throw new Error(`OpenRouter ${res.status}: ${errText}`);
        }
      } else {
        throw new Error(`OpenRouter ${res.status}: ${errText}`);
      }
    }

    const data = (await res.json()) as {
      id: string;
      model: string;
      choices: Array<{
        message: { role: string; content: string };
        finish_reason: string | null;
      }>;
      usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
        cost?: number;
      };
    };

    const latencyMs = Date.now() - start;
    const text = data.choices[0]?.message?.content?.trim() ?? "";
    const inputTokens = data.usage?.prompt_tokens ?? 0;
    const outputTokens = data.usage?.completion_tokens ?? 0;
    // OpenRouter provides cost in USD directly in usage.cost
    const costUsd = data.usage?.cost ?? null;
    const rawStopReason = data.choices[0]?.finish_reason ?? null;

    return {
      text,
      inputTokens,
      outputTokens,
      latencyMs,
      model: data.model ?? input.model,
      costUsd,
      rawStopReason,
    };
  }

  /** Convert Anthropic-style input to OpenAI messages array. */
  private toOpenAiMessages(
    input: LlmCallInput,
  ): Array<{ role: string; content: string }> {
    return [
      { role: "system", content: input.system },
      ...input.messages.map((m) => ({ role: m.role, content: m.content })),
    ];
  }

  /** Deterministic mock — same canned JSON shape as the legacy Claude mock. */
  private mock(input: LlmCallInput, start: number): LlmCallOutput {
    const last = input.messages[input.messages.length - 1]?.content ?? "";
    const isAr = /[\u0600-\u06FF]/.test(last);
    const isRouter = input.system.includes("fast classifier");
    const isSummarizer = input.system.includes("compress an ongoing concierge conversation");

    let text: string;
    if (isRouter) {
      text = JSON.stringify({
        service_type: "luxury_car_rental",
        confidence: 0.65,
        language: isAr ? "ar" : "en",
        vip_signal: false,
        urgency: "normal",
        reasoning: "mock router — no OPENROUTER_API_KEY",
      });
    } else if (isSummarizer) {
      text = JSON.stringify({
        summary: "Customer is exploring a service request; conversation is in early discovery.",
        open_questions: ["dates", "exact preference"],
        confirmed_facts: [],
        service_focus: "unknown",
        language: isAr ? "ar" : "en",
      });
    } else {
      text = JSON.stringify({
        response_to_customer: isAr
          ? "أبشر، خلني آخذ تفاصيل سريعة عشان أرتب لك أحسن خيار. متى التاريخ المتوقع؟"
          : "Of course — let me take a few quick details so I can arrange the best option. What is your preferred date?",
        service_type: "luxury_car_rental",
        status: "gathering_info",
        confidence: 0.65,
        extracted_data: { car_category: "luxury" },
        missing_fields: ["date", "pickup_location"],
        internal_note: "[MOCK] OPENROUTER_API_KEY not configured — stub response.",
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
