import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CONVERSATION_TRANSITIONS, type ConversationStatus } from "@conserige/shared";
import { NotificationEmitterService } from "../notifications/notification-emitter.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class ConversationsService {
  private readonly log = new Logger(ConversationsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: NotificationEmitterService,
    private readonly audit: AuditService,
  ) {}

  async openOrResume(args: { tenantId: string; customerId: string }) {
    // We collapse to a single open conversation per customer at a time.
    const open = await this.prisma.conversation.findFirst({
      where: {
        tenantId: args.tenantId,
        customerId: args.customerId,
        status: { in: ["ACTIVE_AI", "PENDING_HUMAN", "HUMAN_TAKEOVER"] },
      },
      orderBy: { lastMessageAt: "desc" },
    });
    if (open) return open;

    return this.prisma.conversation.create({
      data: {
        tenantId: args.tenantId,
        customerId: args.customerId,
        status: "ACTIVE_AI",
      },
    });
  }

  async transitionTo(
    conversationId: string,
    to: ConversationStatus,
    actor: { actorId: string | null; reason?: string; operatorId?: string | null; tenantId?: string },
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const conv = await tx.conversation.findFirst({
        where: {
          id: conversationId,
          ...(actor.tenantId ? { tenantId: actor.tenantId } : {}),
        },
      });
      if (!conv) throw new NotFoundException("Conversation not found");
      const allowed = CONVERSATION_TRANSITIONS[conv.status as ConversationStatus] ?? [];
      if (!allowed.includes(to)) {
        throw new BadRequestException(`Invalid conversation transition ${conv.status} → ${to}`);
      }
      const data: any = { status: to };
      if (to === "HUMAN_TAKEOVER") {
        data.takeoverToken = { increment: 1 };
        data.currentOperatorId = actor.operatorId ?? actor.actorId ?? null;
      }
      if (to === "ACTIVE_AI") {
        data.currentOperatorId = null;
      }
      const updated = await tx.conversation.update({
        where: { id: conversationId },
        data,
      });
      await this.audit.recordWithClient(tx as any, {
        tenantId: conv.tenantId,
        actorId: actor.actorId ?? undefined,
        action:
          to === "HUMAN_TAKEOVER" ? "TAKEOVER" : to === "ACTIVE_AI" ? "RELEASE" : "TICKET_TRANSITION",
        subjectType: "conversation",
        subjectId: conversationId,
        before: { status: conv.status },
        after: { status: to },
        reason: actor.reason,
      });
      return { updated, fromStatus: conv.status as ConversationStatus, tenantId: conv.tenantId };
    });

    if (to === "PENDING_HUMAN" && result.fromStatus !== "PENDING_HUMAN") {
      void this.notifier.onConversationEscalated({
        tenantId: result.tenantId,
        conversationId,
        reason: actor.reason,
      });
    }
    return result.updated;
  }

  list(args: { tenantId: string; status?: ConversationStatus; page?: number; pageSize?: number }) {
    const page = args.page ?? 1;
    const pageSize = Math.min(args.pageSize ?? 50, 200);
    return this.prisma.conversation.findMany({
      where: {
        tenantId: args.tenantId,
        ...(args.status ? { status: args.status } : {}),
      },
      include: {
        customer: { select: { id: true, fullName: true, preferredName: true, phoneE164: true, vipLevel: true, language: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: [{ pinned: "desc" }, { lastMessageAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
  }

  async get(id: string, tenantId: string) {
    const conv = await this.prisma.conversation.findFirst({
      where: { id, tenantId },
      include: {
        customer: true,
        messages: { orderBy: { createdAt: "asc" }, take: 200 },
        tickets: { include: { serviceType: true }, orderBy: { createdAt: "desc" } },
      },
    });
    if (!conv) throw new NotFoundException("Conversation not found");
    return conv;
  }

  async takeover(conversationId: string, tenantId: string, operatorId: string, reason?: string) {
    return this.transitionTo(conversationId, "HUMAN_TAKEOVER", {
      actorId: operatorId,
      operatorId,
      tenantId,
      reason,
    });
  }

  async release(conversationId: string, tenantId: string, operatorId: string, reason?: string) {
    return this.transitionTo(conversationId, "ACTIVE_AI", {
      actorId: operatorId,
      operatorId,
      tenantId,
      reason,
    });
  }

  async resolve(conversationId: string, tenantId: string, operatorId: string) {
    return this.transitionTo(conversationId, "RESOLVED", { actorId: operatorId, tenantId });
  }
}
