import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AiLogService {
  constructor(private readonly prisma: PrismaService) {}

  async record(args: {
    tenantId: string;
    conversationId?: string | null;
    ticketId?: string | null;
    customerId?: string | null;
    kind: "ROUTER" | "SERVICE" | "SUMMARIZER" | "SAFETY" | "EXTRACTION_REPAIR";
    model: string;
    promptCode: string;
    promptVersion: string;
    inputMessages: unknown;
    inputTokens: number;
    outputRaw: string;
    outputJson?: unknown;
    outputTokens: number;
    outcome:
      | "OK"
      | "RETRY_PARSE"
      | "FAILED_PARSE"
      | "REFUSED"
      | "TIMEOUT"
      | "UPSTREAM_ERROR"
      | "ESCALATED"
      | "FALLBACK";
    fallbackUsed?: boolean;
    injectionFlagged?: boolean;
    confidence?: number | null;
    finalConfidence?: number | null;
    latencyMs: number;
    costUsd?: number | null;
    errorMessage?: string | null;
  }) {
    return this.prisma.aiLog.create({
      data: {
        tenantId: args.tenantId,
        conversationId: args.conversationId ?? null,
        ticketId: args.ticketId ?? null,
        customerId: args.customerId ?? null,
        kind: args.kind,
        model: args.model,
        promptCode: args.promptCode,
        promptVersion: args.promptVersion,
        inputMessages: args.inputMessages as any,
        inputTokens: args.inputTokens,
        outputRaw: args.outputRaw,
        outputJson: (args.outputJson ?? null) as any,
        outputTokens: args.outputTokens,
        outcome: args.outcome,
        fallbackUsed: args.fallbackUsed ?? false,
        injectionFlagged: args.injectionFlagged ?? false,
        confidence: args.confidence ?? null,
        finalConfidence: args.finalConfidence ?? null,
        latencyMs: args.latencyMs,
        costUsd: (args.costUsd ?? null) as any,
        errorMessage: args.errorMessage ?? null,
      },
    });
  }
}
