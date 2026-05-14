import { Module, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ClaudeClient } from "./claude.client";
import { OpenRouterClient } from "./openrouter.client";
import { OllamaClient } from "./ollama.client";
import { FallbackLlmClient } from "./fallback-llm.client";
import { LLM_CLIENT, type LlmClient } from "./llm.client";
import { PromptRegistryService } from "./prompt-registry.service";
import { MemoryService } from "./memory.service";
import { OrchestratorService } from "./orchestrator.service";
import { SafetyService } from "./safety.service";
import { ConversationsModule } from "../modules/conversations/conversations.module";
import { TicketsModule } from "../modules/tickets/tickets.module";
import { AiProcessor } from "./ai.processor";
import { AiLogService } from "./ai-log.service";
import { AiPromptsController } from "./ai-prompts.controller";

@Module({
  imports: [ConversationsModule, TicketsModule],
  providers: [
    {
      provide: LLM_CLIENT,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService): LlmClient => {
        const provider = (cfg.get<string>("LLM_PROVIDER") ?? "openrouter").toLowerCase();
        const log = new Logger("LlmFactory");
        switch (provider) {
          case "anthropic":
            log.log("LLM provider: anthropic (direct)");
            return new ClaudeClient(cfg);
          case "ollama":
            log.log("LLM provider: ollama (local, no fallback)");
            return new OllamaClient(cfg);
          case "hybrid": {
            // Cloud-first with local safety net. OpenRouter answers with the
            // strongest models (Sonnet, GPT-4o-mini); if it's rate-limited,
            // out of credits, or unreachable, Ollama takes over with the
            // local 8B; if THAT also fails, AiProcessor's budget-exhausted
            // handler sends the polite holding message and escalates to a
            // human operator.
            //
            // The fallback model map translates OpenRouter slugs (the
            // primary's tags) into Ollama tags (the secondary's tags).
            // Example: `anthropic/claude-sonnet-4.5` → `gemma4:latest`.
            // Without this, the fallback would try to send Anthropic slugs
            // to Ollama and get a "model not found" error.
            const fallbackMap: Record<string, string> = {};
            for (const role of ["ROUTER", "SERVICE", "SUMMARIZER"] as const) {
              const cloud = cfg.get<string>(`LLM_${role}_MODEL`);
              const local = cfg.get<string>(`OLLAMA_FALLBACK_${role}_MODEL`);
              if (cloud && local) fallbackMap[cloud] = local;
            }
            log.log(
              `LLM provider: hybrid (openrouter → ollama → human), fallback map: ${JSON.stringify(fallbackMap)}`,
            );
            return new FallbackLlmClient(
              new OpenRouterClient(cfg),
              new OllamaClient(cfg),
              "openrouter",
              "ollama",
              (modelTag) => fallbackMap[modelTag] ?? modelTag,
            );
          }
          case "mock":
            log.log("LLM provider: mock (OpenRouter shim, no key required)");
            return new OpenRouterClient(cfg);
          case "openrouter":
          default:
            log.log("LLM provider: openrouter");
            return new OpenRouterClient(cfg);
        }
      },
    },
    // Keep ClaudeClient available as a named provider for tests / direct injection.
    ClaudeClient,
    PromptRegistryService,
    MemoryService,
    SafetyService,
    OrchestratorService,
    AiLogService,
    AiProcessor,
  ],
  controllers: [AiPromptsController],
  exports: [OrchestratorService, PromptRegistryService, AiLogService, LLM_CLIENT],
})
export class AiModule {}
