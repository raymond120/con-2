/**
 * Provider-neutral LLM client interface.
 * Implemented by OpenRouterClient (default) and ClaudeClient (legacy/fallback).
 * OrchestratorService and MemoryService depend only on this interface, never on
 * a concrete provider class.
 */

export interface LlmCallInput {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  model: string;
  maxTokens?: number;
  timeoutMs?: number;
  temperature?: number;
  /** When "json", the adapter requests JSON-mode / structured output from the provider. */
  responseFormat?: "text" | "json";
}

export interface LlmCallOutput {
  text: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  model: string;
  costUsd: number | null;
  rawStopReason: string | null;
}

export interface LlmClient {
  isMock(): boolean;
  call(input: LlmCallInput): Promise<LlmCallOutput>;
}

/** NestJS DI token */
export const LLM_CLIENT = Symbol("LLM_CLIENT");
