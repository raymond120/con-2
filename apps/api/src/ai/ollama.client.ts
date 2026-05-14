import { Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { LlmClient, LlmCallInput, LlmCallOutput } from "./llm.client";

/**
 * Ollama adapter — local-first LLM access via Ollama's native /api/chat endpoint.
 *
 * Why native /api/chat instead of the /v1/chat/completions OpenAI shim:
 *   - Native endpoint exposes `format: "json"` which is the most reliable way
 *     to force valid JSON out of Gemma / Llama / Qwen on Ollama. The OpenAI
 *     shim's `response_format: json_object` is a thinner layer that some
 *     models ignore.
 *   - Token counts are reported as `prompt_eval_count` / `eval_count` (raw,
 *     no estimation).
 *
 * No API key. costUsd is always 0 (local inference is free past the
 * electricity bill — we don't model that).
 */
export class OllamaClient implements LlmClient {
  private readonly log = new Logger(OllamaClient.name);
  private readonly baseUrl: string;
  private readonly defaultMaxTokens: number;
  private readonly defaultTimeoutMs: number;

  constructor(private readonly config: ConfigService) {
    // Strip trailing slash so we can append paths cleanly.
    this.baseUrl = (config.get<string>("OLLAMA_BASE_URL") ?? "http://localhost:11434").replace(
      /\/+$/,
      "",
    );
    this.defaultMaxTokens = Number(config.get("LLM_MAX_TOKENS") ?? 2048);
    // Local inference can be slow on big models — give it a generous default.
    this.defaultTimeoutMs = Number(config.get("OLLAMA_TIMEOUT_MS") ?? 90_000);
    this.log.log(`Ollama client ready (base=${this.baseUrl}, timeout=${this.defaultTimeoutMs}ms)`);
  }

  /**
   * Ollama is "real" inference. We never run it as a mock — if it can't be
   * reached, we surface that as an error and let the FallbackLlmClient (or
   * the AiProcessor's budget-exhausted handler) take over.
   */
  isMock(): boolean {
    return false;
  }

  async call(input: LlmCallInput): Promise<LlmCallOutput> {
    const start = Date.now();
    const controller = new AbortController();
    const timeoutMs = input.timeoutMs ?? this.defaultTimeoutMs;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const body: Record<string, unknown> = {
      model: input.model,
      stream: false,
      messages: [
        { role: "system", content: input.system },
        ...input.messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      options: {
        temperature: input.temperature ?? 0.4,
        num_predict: input.maxTokens ?? this.defaultMaxTokens,
      },
    };

    if (input.responseFormat === "json") {
      // Ollama's native "force JSON" flag — model will only emit valid JSON.
      body.format = "json";
    }

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (err) {
      clearTimeout(timer);
      const e = err as Error;
      // Normalise the error so FallbackLlmClient + AiProcessor can recognise
      // an Ollama outage and route to the next provider / human.
      throw new Error(`Ollama unreachable at ${this.baseUrl}: ${e.message}`);
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "(no body)");
      throw new Error(`Ollama ${res.status}: ${errText.slice(0, 500)}`);
    }

    const data = (await res.json()) as {
      model?: string;
      message?: { role?: string; content?: string };
      done_reason?: string;
      prompt_eval_count?: number;
      eval_count?: number;
    };

    const text = data.message?.content?.trim() ?? "";
    if (!text) {
      throw new Error(`Ollama returned empty content for model=${input.model}`);
    }

    return {
      text,
      inputTokens: data.prompt_eval_count ?? 0,
      outputTokens: data.eval_count ?? 0,
      latencyMs: Date.now() - start,
      model: data.model ?? input.model,
      // Local inference has no marginal $ cost. Setting null would imply
      // "unknown"; 0 is more accurate and keeps the analytics math clean.
      costUsd: 0,
      rawStopReason: data.done_reason ?? "stop",
    };
  }
}
