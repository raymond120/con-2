import { Processor, WorkerHost, InjectQueue } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { UnrecoverableError, type Job, type Queue } from "bullmq";
import { OrchestratorService } from "./orchestrator.service";
import { ConversationsService } from "../modules/conversations/conversations.service";
import { PrismaService } from "../prisma/prisma.service";
import { QUEUE_NAMES } from "../queues/queue.module";

export interface AiProcessJob {
  conversationId: string;
  messageId: string;
  takeoverTokenAtEnqueue: number;
  tenantId: string;
}

/**
 * Bilingual holding message for when the LLM provider is unavailable
 * (rate-limited, out of credits, transient outage). Sent verbatim to the
 * customer so they know we're not ignoring them, then the conversation is
 * escalated to PENDING_HUMAN so an operator picks it up.
 */
const LLM_UNAVAILABLE_FALLBACK =
  "وصلتني رسالتك 🙏 فريق الكونسيرج راح يرجع لك شخصياً خلال دقايق.\n\n" +
  "I've received your message — our concierge team will be with you personally in a few minutes.";

function isLlmBudgetExhausted(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  // OpenRouter / OpenAI / Anthropic surface 402/429 verbatim from the client.
  // Ollama surfaces unreachable / timeout / 5xx — those are also "the LLM
  // can't answer right now", so we treat them the same: send the polite
  // holding reply and hand off to a human, instead of burning BullMQ
  // retries that will all fail identically.
  return (
    /OpenRouter\s+(?:402|429|5\d\d)/i.test(msg) ||
    /insufficient\s*credits/i.test(msg) ||
    /Ollama\s+unreachable/i.test(msg) ||
    /Ollama\s+5\d\d/i.test(msg) ||
    /ollama returned empty content/i.test(msg) ||
    /Both providers failed/i.test(msg)
  );
}

@Processor(QUEUE_NAMES.AI_PROCESS, { concurrency: 8 })
export class AiProcessor extends WorkerHost {
  private readonly log = new Logger(AiProcessor.name);

  constructor(
    private readonly orchestrator: OrchestratorService,
    private readonly conversations: ConversationsService,
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.WHATSAPP_OUTBOUND) private readonly outbound: Queue,
  ) {
    super();
  }

  async process(job: Job<AiProcessJob>): Promise<void> {
    const { conversationId, messageId, takeoverTokenAtEnqueue } = job.data;
    this.log.log(`AI processing conv=${conversationId} msg=${messageId}`);

    let result;
    try {
      result = await this.orchestrator.processInbound({
        conversationId,
        messageId,
        takeoverTokenAtEnqueue,
      });
    } catch (err) {
      if (isLlmBudgetExhausted(err)) {
        // The LLM provider is refusing service (no credits / rate limited).
        // Don't burn 4 BullMQ retries — every retry costs more credits and
        // delays the customer further. Send a graceful holding reply, hand
        // the conversation to a human, and mark this job non-retryable.
        this.log.warn(
          `LLM unavailable (${(err as Error).message.slice(0, 80)}…) — sending fallback and escalating conv=${conversationId}`,
        );
        await this.outbound.add(
          "send",
          {
            conversationId,
            text: LLM_UNAVAILABLE_FALLBACK,
            sender: "SYSTEM",
            takeoverTokenAtEnqueue,
            isEscalationHandoff: true,
          },
          { delay: this.orchestrator.computeSendDelayMs() },
        );
        // Only escalate if the conversation is still ACTIVE_AI. Trying to
        // escalate an already-handed-off conversation throws on the state
        // machine (PENDING_HUMAN→PENDING_HUMAN is intentionally illegal).
        const current = await this.prisma.conversation.findUnique({
          where: { id: conversationId },
          select: { status: true },
        });
        if (current?.status === "ACTIVE_AI") {
          await this.conversations
            .transitionTo(conversationId, "PENDING_HUMAN", {
              actorId: null,
              reason: "LLM provider unavailable (credit/rate limit)",
            })
            .catch((e) => this.log.error(`Failed to escalate: ${(e as Error).message}`));
        } else {
          this.log.log(
            `Conversation ${conversationId} already in ${current?.status ?? "?"}; skipping re-escalation.`,
          );
        }
        // BullMQ treats UnrecoverableError as terminal — no retries, marked failed.
        throw new UnrecoverableError("LLM provider unavailable; escalated to human");
      }
      // Anything else: let BullMQ retry per the queue's default policy.
      throw err;
    }

    if (result.outboundText && !result.escalated) {
      await this.outbound.add(
        "send",
        {
          conversationId,
          text: result.outboundText,
          sender: "AI",
          takeoverTokenAtEnqueue,
        },
        {
          delay: this.orchestrator.computeSendDelayMs(),
        },
      );
    } else if (result.outboundText && result.escalated) {
      // Even on escalation, we send one polite holding reply.
      await this.outbound.add(
        "send",
        {
          conversationId,
          text: result.outboundText,
          sender: "AI",
          takeoverTokenAtEnqueue,
          isEscalationHandoff: true,
        },
        { delay: this.orchestrator.computeSendDelayMs() },
      );
    }
  }
}
