import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Inject,
  BadRequestException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { PrismaService } from "../prisma/prisma.service";
import { ConversationsService } from "../modules/conversations/conversations.service";
import { MessagesService } from "../modules/messages/messages.service";
import { QUEUE_NAMES } from "../queues/queue.module";
import { SERVICE_CODES } from "@conserige/shared";
import { AuditService } from "../modules/audit/audit.service";

/**
 * Customer-portal data accessors. Every read is double-scoped on
 * tenantId AND customerId. Every write that violates that scope is
 * audited and refused.
 *
 * Output is intentionally NARROWER than the operator side: internal
 * notes, AI confidence, margin, supplier names, internal events are all
 * stripped before reaching the customer surface.
 */
@Injectable()
export class CustomerPortalService {
  private readonly log = new Logger(CustomerPortalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    @InjectQueue(QUEUE_NAMES.AI_PROCESS) private readonly aiQueue: Queue,
  ) {}

  /**
   * Customer-portal "new request" entry point.
   *
   * Mirrors the WhatsApp inbound flow exactly: open or resume the
   * customer's conversation, record an INBOUND message in the customer's
   * voice, then enqueue the AI orchestrator. The orchestrator owns the
   * router → service-prompt → ticket-upsert pipeline; we deliberately do
   * NOT short-circuit it here, so the customer sees the same AI
   * behaviour as WhatsApp users.
   */
  async submitNewRequest(args: {
    tenantId: string;
    customerId: string;
    serviceCode: string;
    text: string;
  }): Promise<{ conversationId: string; messageId: string }> {
    const trimmed = args.text.trim();
    if (trimmed.length < 5) {
      throw new BadRequestException("Please describe your request in a sentence or two");
    }
    if (args.serviceCode !== "auto" && !SERVICE_CODES.includes(args.serviceCode as any)) {
      throw new BadRequestException("Unknown service code");
    }

    const conv = await this.conversations.openOrResume({
      tenantId: args.tenantId,
      customerId: args.customerId,
    });

    // Tag the message with the customer-picked service hint so the
    // router has a head start. The text body itself is what the AI
    // ultimately reads.
    const synthetic = `[via:portal][service:${args.serviceCode}] ${trimmed}`;
    const providerMessageId = `portal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const message = await this.messages.recordInbound({
      conversationId: conv.id,
      providerMessageId,
      kind: "text",
      text: synthetic,
      raw: { source: "customer_portal", serviceCode: args.serviceCode },
    });

    if (conv.status !== "HUMAN_TAKEOVER") {
      await this.aiQueue.add(
        "process",
        {
          conversationId: conv.id,
          messageId: message.id,
          tenantId: args.tenantId,
          takeoverTokenAtEnqueue: conv.takeoverToken,
        },
        { jobId: `${conv.id}-${message.id}` },
      );
    }

    return { conversationId: conv.id, messageId: message.id };
  }

  async listTickets(args: { tenantId: string; customerId: string }) {
    const tickets = await this.prisma.ticket.findMany({
      where: { tenantId: args.tenantId, customerId: args.customerId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        reference: true,
        title: true,
        status: true,
        priority: true,
        createdAt: true,
        responseSlaAt: true,
        completedAt: true,
        cancelledAt: true,
        finalValueQar: true,
        estimatedValueQar: true,
        serviceType: { select: { code: true, nameEn: true, nameAr: true, icon: true } },
      },
    });
    return tickets;
  }

  async getTicket(args: { tenantId: string; customerId: string; ticketId: string }) {
    const t = await this.prisma.ticket.findUnique({
      where: { id: args.ticketId },
      include: {
        serviceType: { select: { code: true, nameEn: true, nameAr: true, icon: true } },
        events: {
          where: { kind: { not: "NOTE" } }, // hide internal operator notes
          orderBy: { createdAt: "asc" },
          take: 50,
        },
      },
    });
    if (!t) throw new NotFoundException("Ticket not found");
    if (t.tenantId !== args.tenantId || t.customerId !== args.customerId) {
      await this.auditUnauthorized(args, "ticket", args.ticketId);
      throw new ForbiddenException("Not your ticket");
    }
    // Strip internal-only fields before returning.
    return {
      id: t.id,
      reference: t.reference,
      title: t.title,
      status: t.status,
      priority: t.priority,
      extractedData: t.extractedData,
      missingFields: t.missingFields,
      createdAt: t.createdAt,
      responseSlaAt: t.responseSlaAt,
      dispatchedAt: t.dispatchedAt,
      inProgressAt: t.inProgressAt,
      completedAt: t.completedAt,
      cancelledAt: t.cancelledAt,
      // We expose the customer-visible monetary fields only.
      estimatedValueQar: t.estimatedValueQar,
      finalValueQar: t.finalValueQar,
      serviceType: t.serviceType,
      events: t.events.map((e) => ({
        id: e.id,
        kind: e.kind,
        message: e.message,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        createdAt: e.createdAt,
      })),
      // Explicit "we hide" markers — useful for the test suite.
      _hidden: ["aiNote", "aiConfidence", "marginQar", "internal_notes", "supplier_internal"],
    };
  }

  /**
   * Conversation messages — same as the WhatsApp thread. Customer can
   * read their own conversation; operator-private metadata is stripped.
   */
  async listMessages(args: { tenantId: string; customerId: string }) {
    const conv = await this.prisma.conversation.findFirst({
      where: { tenantId: args.tenantId, customerId: args.customerId },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (!conv) return { conversationId: null, messages: [] };
    const messages = await this.prisma.message.findMany({
      where: { conversationId: conv.id },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: {
        id: true,
        direction: true,
        sender: true,
        kind: true,
        text: true,
        language: true,
        createdAt: true,
      },
    });
    return { conversationId: conv.id, messages };
  }

  private async auditUnauthorized(
    args: { tenantId: string; customerId: string },
    subjectType: string,
    subjectId: string,
  ) {
    try {
      await this.audit.record({
        tenantId: args.tenantId,
        action: "UNAUTHORIZED_ACCESS",
        subjectType,
        subjectId,
        reason: `customer ${args.customerId} attempted cross-customer access`,
      });
    } catch (e) {
      this.log.warn(`Failed to write UNAUTHORIZED_ACCESS audit row: ${(e as Error).message}`);
    }
  }
}
