import { Injectable, Logger, Inject } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { LLM_CLIENT, type LlmClient } from "./llm.client";
import { PromptRegistryService } from "./prompt-registry.service";
import { MemoryService } from "./memory.service";
import { SafetyService } from "./safety.service";
import { AiLogService } from "./ai-log.service";
import {
  parseAiResponse,
  parseAiRouter,
  validateExtractedData,
  AI_CONFIDENCE_THRESHOLDS,
  AI_TIMING,
  type AiServiceResponse,
  type AiRouterResponse,
} from "@conserige/shared";
import { ConversationsService } from "../modules/conversations/conversations.service";
import { TicketsService } from "../modules/tickets/tickets.service";

export interface OrchestratorResult {
  outboundText: string | null;
  serviceCode: string;
  status: AiServiceResponse["status"];
  nextAction: AiServiceResponse["next_action"];
  ticketId: string | null;
  escalated: boolean;
  finalConfidence: number;
}

/**
 * The heart of the AI agent. Runs:
 *   1. Safety pre-scan
 *   2. Router (cheap classifier)
 *   3. Service prompt
 *   4. Validate JSON + service-specific extracted_data
 *   5. Apply deterministic escalation rules
 *   6. Persist AI logs
 *   7. Update conversation state, ticket draft
 *   8. Decide outbound
 */
@Injectable()
export class OrchestratorService {
  private readonly log = new Logger(OrchestratorService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LLM_CLIENT) private readonly llm: LlmClient,
    private readonly registry: PromptRegistryService,
    private readonly memory: MemoryService,
    private readonly safety: SafetyService,
    private readonly aiLog: AiLogService,
    private readonly conversations: ConversationsService,
    private readonly tickets: TicketsService,
    private readonly config: ConfigService,
  ) {}

  async processInbound(args: {
    conversationId: string;
    messageId: string;
    takeoverTokenAtEnqueue: number;
  }): Promise<OrchestratorResult> {
    const conv = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: args.conversationId },
      include: { customer: true },
    });

    if (conv.status === "HUMAN_TAKEOVER") {
      this.log.log(`Conversation ${conv.id} is in HUMAN_TAKEOVER; AI will not respond.`);
      return this.empty("smalltalk", "wait_customer", "smalltalk", null);
    }

    if (conv.takeoverToken !== args.takeoverTokenAtEnqueue) {
      this.log.warn(`Stale AI job for conversation ${conv.id}; aborting.`);
      return this.empty("smalltalk", "wait_customer", "smalltalk", null);
    }

    const inbound = await this.prisma.message.findUniqueOrThrow({
      where: { id: args.messageId },
    });

    // ── Idempotency guards ──────────────────────────────────────────────
    // (1) Newer-inbound supersedes: if the customer fired more messages while
    //     this job was waiting in the queue, the newer message has its own
    //     AI job. Skip this one so we don't reply to an already-superseded
    //     turn (collapses bursts of "salam" / "هلا" / "?" into one reply).
    const newerInbound = await this.prisma.message.findFirst({
      where: {
        conversationId: conv.id,
        direction: "INBOUND",
        createdAt: { gt: inbound.createdAt },
      },
      select: { id: true, createdAt: true },
    });
    if (newerInbound) {
      this.log.log(
        `Skipping AI job conv=${conv.id} msg=${inbound.id}: superseded by newer inbound ${newerInbound.id}`,
      );
      return this.empty("smalltalk", "wait_customer", "smalltalk", null);
    }

    // (2) Outbound-already-sent: if a retry of this same job (or a
    //     concurrent worker) already produced an AI outbound after this
    //     inbound, do not produce a second one.
    const existingReply = await this.prisma.message.findFirst({
      where: {
        conversationId: conv.id,
        direction: "OUTBOUND",
        sender: "AI",
        createdAt: { gt: inbound.createdAt },
      },
      select: { id: true, createdAt: true },
    });
    if (existingReply) {
      this.log.log(
        `Skipping AI job conv=${conv.id} msg=${inbound.id}: outbound ${existingReply.id} already exists`,
      );
      return this.empty("smalltalk", "wait_customer", "smalltalk", null);
    }
    // ─────────────────────────────────────────────────────────────────────

    const safetyScan = this.safety.scan(inbound.text ?? "");

    if (safetyScan.injectionSuspected) {
      await this.prisma.conversation.update({
        where: { id: conv.id },
        data: { injectionFlagged: true },
      });
    }

    // 1. Router
    const router = await this.runRouter(conv.id, conv.customerId, inbound.text ?? "");

    // 2. Service prompt
    const serviceCodeForPrompt =
      router?.service_type && router.service_type !== "smalltalk" && router.service_type !== "out_of_scope"
        ? router.service_type
        : "restaurant"; // fallback to a benign service for prompt selection
    const isSmalltalk = router?.service_type === "smalltalk";
    const isOOS = router?.service_type === "out_of_scope";

    const ctx = await this.memory.buildContext(conv.id);
    const servicePrompt = this.registry.service(
      isSmalltalk || isOOS ? "restaurant" : serviceCodeForPrompt,
    );

    const systemMessage = `${ctx.systemMessage}\n\n# SERVICE-SPECIFIC INSTRUCTIONS (${servicePrompt.code} v${servicePrompt.version})\n${servicePrompt.body}`;

    const start = Date.now();
    const serviceModel =
      this.config.get<string>("LLM_SERVICE_MODEL") ??
      this.config.getOrThrow<string>("ANTHROPIC_SERVICE_MODEL"); // legacy alias
    const callResult = await this.llm.call({
      system: systemMessage,
      messages: ctx.messages.length > 0 ? ctx.messages : [{ role: "user", content: inbound.text ?? "" }],
      model: serviceModel,
      responseFormat: "json",
    });

    let parsed = parseAiResponse(callResult.text);
    let retried = false;
    if (!parsed.ok) {
      // One retry with a stricter reminder.
      retried = true;
      const retry = await this.llm.call({
        system: systemMessage + "\n\nIMPORTANT: respond ONLY with the JSON object. No prose, no code fences.",
        messages: ctx.messages.length > 0 ? ctx.messages : [{ role: "user", content: inbound.text ?? "" }],
        model: serviceModel,
        responseFormat: "json",
      });
      parsed = parseAiResponse(retry.text);
      callResult.text = retry.text;
      callResult.latencyMs = retry.latencyMs;
      callResult.inputTokens += retry.inputTokens;
      callResult.outputTokens += retry.outputTokens;
    }

    if (!parsed.ok) {
      await this.aiLog.record({
        tenantId: conv.tenantId,
        conversationId: conv.id,
        customerId: conv.customerId,
        kind: "SERVICE",
        model: callResult.model,
        promptCode: servicePrompt.code,
        promptVersion: servicePrompt.version,
        inputMessages: ctx.messages,
        inputTokens: callResult.inputTokens,
        outputRaw: callResult.text,
        outputTokens: callResult.outputTokens,
        outcome: "FAILED_PARSE",
        latencyMs: callResult.latencyMs,
        costUsd: callResult.costUsd,
        errorMessage: parsed.error,
      });
      await this.escalate(conv.id, "AI failed to produce valid JSON twice");
      return this.empty("needs_human", "escalate", "unknown", null, true);
    }

    let response: AiServiceResponse = parsed.data;

    // Validate extracted_data against service-specific schema (if applicable).
    let extractionValid = true;
    if (response.service_type !== "unknown" && response.service_type !== "smalltalk" && response.service_type !== "out_of_scope") {
      const v = validateExtractedData(response.service_type, response.extracted_data);
      extractionValid = v.ok;
    }

    // Apply orchestrator confidence adjustment.
    let finalConfidence = response.confidence;
    if ((response.missing_fields?.length ?? 0) > 5) finalConfidence -= 0.2;
    if ((inbound.text ?? "").trim().split(/\s+/).length < 4) finalConfidence -= 0.15;
    if (extractionValid) finalConfidence += 0.1;
    finalConfidence = Math.max(0, Math.min(1, finalConfidence));

    // Output safety filter.
    const masterBody = this.registry.master().body;
    if (!this.safety.outputAllowed(masterBody, response.response_to_customer)) {
      this.log.warn(`Output filter blocked AI response on conv ${conv.id}; escalating`);
      await this.aiLog.record({
        tenantId: conv.tenantId,
        conversationId: conv.id,
        customerId: conv.customerId,
        kind: "SERVICE",
        model: callResult.model,
        promptCode: servicePrompt.code,
        promptVersion: servicePrompt.version,
        inputMessages: ctx.messages,
        inputTokens: callResult.inputTokens,
        outputRaw: callResult.text,
        outputJson: response,
        outputTokens: callResult.outputTokens,
        outcome: "REFUSED",
        injectionFlagged: safetyScan.injectionSuspected,
        confidence: response.confidence,
        finalConfidence,
        latencyMs: callResult.latencyMs,
        costUsd: callResult.costUsd,
      });
      await this.escalate(conv.id, "Output filter blocked");
      return this.empty("needs_human", "escalate", response.service_type as string, null, true);
    }

    // Deterministic escalation rules. Pure smalltalk (greetings, thanks, etc.)
    // is *expected* to score low confidence — confidence-based escalation must
    // not fire there, otherwise every "salam alaikum" gets routed to a human.
    // We still escalate on hard signals (anger, refund, emergency, injection).
    const isConfidenceTooLow = finalConfidence < AI_CONFIDENCE_THRESHOLDS.ESCALATE_BELOW;
    const mustEscalate =
      response.next_action === "escalate" ||
      response.customer_signals.sentiment === "frustrated" ||
      response.customer_signals.sentiment === "angry" ||
      response.customer_signals.urgency === "emergency" ||
      (isConfidenceTooLow && !isSmalltalk && !isOOS) ||
      safetyScan.refundOrComplaint ||
      safetyScan.emergency ||
      safetyScan.injectionSuspected;

    // Persist AI log.
    await this.aiLog.record({
      tenantId: conv.tenantId,
      conversationId: conv.id,
      customerId: conv.customerId,
      kind: "SERVICE",
      model: callResult.model,
      promptCode: servicePrompt.code,
      promptVersion: servicePrompt.version,
      inputMessages: ctx.messages,
      inputTokens: callResult.inputTokens,
      outputRaw: callResult.text,
      outputJson: response,
      outputTokens: callResult.outputTokens,
      outcome: retried ? "RETRY_PARSE" : mustEscalate ? "ESCALATED" : "OK",
      injectionFlagged: safetyScan.injectionSuspected,
      confidence: response.confidence,
      finalConfidence,
      latencyMs: callResult.latencyMs,
      costUsd: callResult.costUsd,
    });

    // Upsert ticket draft if a real service is identified.
    let ticketId: string | null = null;
    if (
      response.service_type !== "unknown" &&
      response.service_type !== "smalltalk" &&
      response.service_type !== "out_of_scope"
    ) {
      ticketId = await this.tickets.upsertDraftFromAi({
        tenantId: conv.tenantId,
        conversationId: conv.id,
        customerId: conv.customerId,
        serviceCode: response.service_type as string,
        extractedData: response.extracted_data,
        missingFields: response.missing_fields,
        aiConfidence: finalConfidence,
        aiNote: response.internal_note,
        aiResponse: response,
      });
    }

    // Refresh rolling summary if due (don't block outbound).
    void this.memory.maybeRefreshSummary(conv.id);

    // Late-stage idempotency: while we were calling the LLM (5-10 s), the
    // customer may have fired follow-up messages. Each of those has its
    // own AI job that will produce a fresher reply, so drop this one.
    // This is the check that actually protects against burst-typing because
    // by now the parallel inbound processors have committed their rows.
    const newerSinceLlm = await this.prisma.message.findFirst({
      where: {
        conversationId: conv.id,
        direction: "INBOUND",
        createdAt: { gt: inbound.createdAt },
      },
      select: { id: true },
    });
    if (newerSinceLlm) {
      this.log.log(
        `Dropping AI reply for conv=${conv.id} msg=${inbound.id}: newer inbound ${newerSinceLlm.id} arrived during LLM call`,
      );
      return this.empty(response.status, "wait_customer", response.service_type as string, ticketId);
    }

    if (mustEscalate) {
      await this.escalate(conv.id, this.escalationReason(response, safetyScan, finalConfidence));
      return {
        outboundText: response.response_to_customer, // we still send a single safe reply, then operators take it from here
        serviceCode: response.service_type as string,
        status: "needs_human",
        nextAction: "escalate",
        ticketId,
        escalated: true,
        finalConfidence,
      };
    }

    // For smalltalk we always send the greeting back, even if the model
    // (over-cautiously) marked next_action as "wait_customer".
    const outbound =
      isSmalltalk
        ? response.response_to_customer
        : response.next_action === "wait_customer"
          ? null
          : response.response_to_customer;

    return {
      outboundText: outbound,
      serviceCode: response.service_type as string,
      status: response.status,
      nextAction: response.next_action,
      ticketId,
      escalated: false,
      finalConfidence,
    };
  }

  private async runRouter(
    conversationId: string,
    customerId: string,
    text: string,
  ): Promise<AiRouterResponse | null> {
    const router = this.registry.router();
    const routerModel =
      this.config.get<string>("LLM_ROUTER_MODEL") ??
      this.config.getOrThrow<string>("ANTHROPIC_ROUTER_MODEL"); // legacy alias
    const out = await this.llm.call({
      system: router.body,
      messages: [{ role: "user", content: text }],
      model: routerModel,
      maxTokens: 256,
      temperature: 0.1,
      responseFormat: "json",
    });
    const parsed = parseAiRouter(out.text);
    const conv = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    await this.aiLog.record({
      tenantId: conv!.tenantId,
      conversationId,
      customerId,
      kind: "ROUTER",
      model: out.model,
      promptCode: router.code,
      promptVersion: router.version,
      inputMessages: [{ role: "user", content: text }],
      inputTokens: out.inputTokens,
      outputRaw: out.text,
      outputJson: parsed.ok ? parsed.data : undefined,
      outputTokens: out.outputTokens,
      outcome: parsed.ok ? "OK" : "FAILED_PARSE",
      latencyMs: out.latencyMs,
      costUsd: out.costUsd,
      errorMessage: parsed.ok ? null : parsed.error,
    });
    return parsed.ok ? parsed.data : null;
  }

  private async escalate(conversationId: string, reason: string) {
    await this.conversations.transitionTo(conversationId, "PENDING_HUMAN", {
      actorId: null,
      reason,
    });
  }

  private escalationReason(
    response: AiServiceResponse,
    scan: { injectionSuspected: boolean; refundOrComplaint: boolean; emergency: boolean },
    finalConfidence: number,
  ): string {
    if (scan.emergency) return "Emergency keyword detected";
    if (scan.injectionSuspected) return "Prompt-injection markers detected";
    if (scan.refundOrComplaint) return "Refund/complaint keyword detected";
    if (response.customer_signals.sentiment === "angry") return "Customer angry";
    if (response.customer_signals.sentiment === "frustrated") return "Customer frustrated";
    if (response.customer_signals.urgency === "emergency") return "AI flagged emergency urgency";
    if (finalConfidence < AI_CONFIDENCE_THRESHOLDS.ESCALATE_BELOW) return `Low confidence: ${finalConfidence.toFixed(2)}`;
    if (response.next_action === "escalate") return "AI requested escalation";
    return "Escalation rule triggered";
  }

  private empty(
    status: AiServiceResponse["status"],
    nextAction: AiServiceResponse["next_action"],
    serviceCode: string,
    ticketId: string | null,
    escalated = false,
  ): OrchestratorResult {
    return {
      outboundText: null,
      serviceCode,
      status,
      nextAction,
      ticketId,
      escalated,
      finalConfidence: 0,
    };
  }

  /** Apply small humanizing delay and jitter before sending outbound. */
  computeSendDelayMs(): number {
    return AI_TIMING.MIN_REPLY_DELAY_MS + Math.floor(Math.random() * AI_TIMING.REPLY_JITTER_MS);
  }
}
