import { Logger } from "@nestjs/common";
import type { LlmClient, LlmCallInput, LlmCallOutput } from "./llm.client";

/**
 * Optional rewriter that maps a model tag intended for the primary provider
 * (e.g. `gemma4:31b` for Ollama) to a tag the secondary understands
 * (e.g. `openai/gpt-4o-mini` for OpenRouter). Returning the input unchanged
 * means "use the same tag on both providers" (only sensible if both
 * providers actually host that tag, which is rare).
 */
export type ModelRewriter = (modelForPrimary: string) => string;

/**
 * Layered LLM client: tries `primary` first, falls through to `secondary`
 * on any error. Used to chain a free local provider (Ollama) with a cloud
 * provider (OpenRouter), so the assistant keeps answering when the laptop
 * GPU is busy / off / Ollama crashed.
 *
 * Both errors are bubbled up so the caller (AiProcessor) can recognise the
 * "all providers exhausted" condition and trigger the polite escalation
 * fallback. We deliberately do NOT swallow the secondary's error — losing
 * the failure shape would hide budget-exhaustion detection from the
 * AiProcessor's `isLlmBudgetExhausted()` regex.
 */
export class FallbackLlmClient implements LlmClient {
  private readonly log = new Logger(FallbackLlmClient.name);

  constructor(
    private readonly primary: LlmClient,
    private readonly secondary: LlmClient,
    private readonly primaryName: string,
    private readonly secondaryName: string,
    /**
     * Translate primary→secondary model tag. Without this, a hybrid chain
     * would try to send (e.g.) `gemma4:31b` to OpenRouter and 404 on every
     * fallback. The factory wires this from env vars.
     */
    private readonly rewriteModel: ModelRewriter = (m) => m,
  ) {
    this.log.log(`Fallback chain: ${primaryName} → ${secondaryName}`);
  }

  isMock(): boolean {
    // Only "fully mock" if BOTH layers are mock — otherwise real inference
    // is still possible somewhere in the chain.
    return this.primary.isMock() && this.secondary.isMock();
  }

  async call(input: LlmCallInput): Promise<LlmCallOutput> {
    try {
      return await this.primary.call(input);
    } catch (primaryErr) {
      const pmsg = (primaryErr as Error).message ?? String(primaryErr);
      this.log.warn(
        `[${this.primaryName}] failed (${pmsg.slice(0, 120)}…) — falling back to ${this.secondaryName}`,
      );
      const remappedModel = this.rewriteModel(input.model);
      const secondaryInput: LlmCallInput =
        remappedModel === input.model ? input : { ...input, model: remappedModel };
      try {
        const result = await this.secondary.call(secondaryInput);
        // Annotate the model string so logs make it obvious we used the
        // backup. Helps when investigating "why did this answer feel off?"
        return { ...result, model: `${result.model} [via ${this.secondaryName}-fallback]` };
      } catch (secondaryErr) {
        const smsg = (secondaryErr as Error).message ?? String(secondaryErr);
        this.log.error(
          `Both providers failed. ${this.primaryName}=${pmsg.slice(0, 80)} | ${this.secondaryName}=${smsg.slice(0, 80)}`,
        );
        // Re-throw the secondary's error — that's the one with the most
        // informative shape (e.g. "OpenRouter 402"), which downstream
        // budget detection looks for.
        throw secondaryErr;
      }
    }
  }
}
