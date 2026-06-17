import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import {
  TICKET_TRANSITIONS,
  type TicketStatus,
  type TicketPriority,
  type AiServiceResponse,
  SLA_VIP_MULTIPLIER,
} from "@conserige/shared";
import { NotificationEmitterService } from "../notifications/notification-emitter.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class TicketsService {
  private readonly log = new Logger(TicketsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: NotificationEmitterService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Called by the AI orchestrator after every successful turn.
   * Creates a DRAFT ticket if none exists for this conversation+service,
   * or updates the existing one with new extracted data.
   */
  async upsertDraftFromAi(args: {
    tenantId: string;
    conversationId: string;
    customerId: string;
    serviceCode: string;
    extractedData: Record<string, unknown>;
    missingFields: string[];
    aiConfidence: number;
    aiNote: string;
    aiResponse: AiServiceResponse;
  }): Promise<string> {
    const service = await this.prisma.serviceType.findUnique({
      where: { tenantId_code: { tenantId: args.tenantId, code: args.serviceCode } },
    });
    if (!service) {
      this.log.warn(`Unknown service code ${args.serviceCode} from AI; skipping ticket upsert`);
      return "";
    }

    // Reuse the most recent open ticket for this conversation + service.
    const existing = await this.prisma.ticket.findFirst({
      where: {
        conversationId: args.conversationId,
        tenantId: args.tenantId,
        serviceTypeId: service.id,
        status: { notIn: ["COMPLETED", "CANCELLED", "FAILED"] },
      },
      orderBy: { createdAt: "desc" },
    });

    const merged: Record<string, unknown> = existing
      ? { ...((existing.extractedData as object) ?? {}), ...args.extractedData }
      : args.extractedData;

    const customer = await this.prisma.customer.findFirst({
      where: { id: args.customerId, tenantId: args.tenantId },
    });
    if (!customer) throw new NotFoundException("Customer not found");

    const slaMultiplier =
      SLA_VIP_MULTIPLIER[customer.vipLevel as keyof typeof SLA_VIP_MULTIPLIER] ?? 1;
    const responseMin = Math.round(service.defaultSlaMinutes * slaMultiplier);

    const title = this.deriveTitle(args.serviceCode, merged);

    if (existing) {
      const newStatus = args.aiResponse.status === "ready_to_dispatch" && existing.status === "DRAFT"
        ? "INFO_GATHERING"
        : existing.status;
      const updated = await this.prisma.ticket.update({
        where: { id: existing.id },
        data: {
          extractedData: merged as Prisma.InputJsonValue,
          missingFields: args.missingFields,
          aiConfidence: args.aiConfidence,
          aiNote: args.aiNote,
          status: newStatus as any,
          title,
        },
      });
      await this.prisma.ticketEvent.create({
        data: {
          ticketId: updated.id,
          kind: "AI_EXTRACTION",
          payload: {
            extracted: args.extractedData,
            missing: args.missingFields,
            confidence: args.aiConfidence,
          } as Prisma.InputJsonValue,
        },
      });
      return updated.id;
    }

    const reference = await this.makeReference(args.tenantId);
    const created = await this.prisma.ticket.create({
      data: {
        reference,
        tenantId: args.tenantId,
        customerId: args.customerId,
        conversationId: args.conversationId,
        serviceTypeId: service.id,
        status: "DRAFT",
        priority: this.priorityFromSignals(args.aiResponse, customer.vipLevel),
        title,
        extractedData: merged as Prisma.InputJsonValue,
        missingFields: args.missingFields,
        aiConfidence: args.aiConfidence,
        aiNote: args.aiNote,
        responseSlaAt: new Date(Date.now() + responseMin * 60_000),
      },
    });
    await this.prisma.ticketEvent.create({
      data: {
        ticketId: created.id,
        kind: "AI_EXTRACTION",
        payload: {
          initial: args.extractedData,
          confidence: args.aiConfidence,
        } as Prisma.InputJsonValue,
      },
    });
    return created.id;
  }

  async transition(
    ticketId: string,
    tenantId: string,
    to: TicketStatus,
    actor: { actorId: string | null; reason?: string },
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const t = await tx.ticket.findFirst({ where: { id: ticketId, tenantId } });
      if (!t) throw new NotFoundException("Ticket not found");
      const allowed = TICKET_TRANSITIONS[t.status as TicketStatus] ?? [];
      if (!allowed.includes(to)) {
        throw new BadRequestException(`Invalid ticket transition ${t.status} → ${to}`);
      }
      const data: any = { status: to };
      if (to === "DISPATCHED_TO_SUPPLIER") data.dispatchedAt = new Date();
      if (to === "IN_PROGRESS") data.inProgressAt = new Date();
      if (to === "COMPLETED") data.completedAt = new Date();
      if (to === "CANCELLED") data.cancelledAt = new Date();

      const updated = await tx.ticket.update({ where: { id: ticketId }, data });
      await tx.ticketEvent.create({
        data: {
          ticketId,
          kind: "STATE_CHANGE",
          fromStatus: t.status,
          toStatus: to,
          actorId: actor.actorId,
          message: actor.reason,
        },
      });
      await this.audit.recordWithClient(tx as any, {
        tenantId: t.tenantId,
        actorId: actor.actorId ?? undefined,
        action: "TICKET_TRANSITION",
        subjectType: "ticket",
        subjectId: ticketId,
        before: { status: t.status },
        after: { status: to },
        reason: actor.reason,
      });
      return { updated, fromStatus: t.status as string };
    });

    void this.notifier.onTicketTransition({
      tenantId: result.updated.tenantId,
      ticketId: result.updated.id,
      fromStatus: result.fromStatus,
      toStatus: to,
      actorId: actor.actorId,
      reason: actor.reason,
    });
    return result.updated;
  }

  async list(args: {
    tenantId: string;
    status?: TicketStatus;
    assignedOperatorId?: string;
    serviceCode?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = args.page ?? 1;
    const pageSize = Math.min(args.pageSize ?? 50, 200);
    return this.prisma.ticket.findMany({
      where: {
        tenantId: args.tenantId,
        ...(args.status ? { status: args.status } : {}),
        ...(args.assignedOperatorId ? { assignedOperatorId: args.assignedOperatorId } : {}),
        ...(args.serviceCode
          ? { serviceType: { code: args.serviceCode } }
          : {}),
      },
      include: {
        serviceType: true,
        customer: { select: { id: true, fullName: true, preferredName: true, phoneE164: true, vipLevel: true } },
        assignedOperator: { select: { id: true, fullName: true } },
      },
      orderBy: [
        { priority: "desc" },
        { createdAt: "desc" },
      ],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
  }

  async get(id: string, tenantId: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, tenantId },
      include: {
        serviceType: true,
        customer: true,
        conversation: true,
        events: { orderBy: { createdAt: "desc" }, take: 200 },
        supplierAssignments: { include: { supplier: true } },
        attachments: true,
        transactions: true,
      },
    });
    if (!ticket) throw new NotFoundException("Ticket not found");
    return ticket;
  }

  async assign(ticketId: string, tenantId: string, operatorId: string | null, actorId: string) {
    const before = await this.prisma.ticket.findFirst({ where: { id: ticketId, tenantId } });
    if (!before) throw new NotFoundException("Ticket not found");
    if (operatorId) {
      const operator = await this.prisma.operator.findFirst({ where: { id: operatorId, tenantId, deletedAt: null } });
      if (!operator) throw new BadRequestException("Invalid operator");
    }
    const updated = await this.prisma.ticket.update({
      where: { id: ticketId },
      data: { assignedOperatorId: operatorId },
    });
    await this.prisma.ticketEvent.create({
      data: {
        ticketId,
        kind: "ASSIGNMENT_CHANGE",
        actorId,
        payload: { from: before.assignedOperatorId, to: operatorId },
      },
    });
    void this.notifier.onTicketAssigned({
      tenantId: updated.tenantId,
      ticketId: updated.id,
      operatorId,
      actorId,
    });
    return updated;
  }

  async setPriority(ticketId: string, tenantId: string, priority: TicketPriority, actorId: string) {
    const before = await this.prisma.ticket.findFirst({ where: { id: ticketId, tenantId } });
    if (!before) throw new NotFoundException("Ticket not found");
    const updated = await this.prisma.ticket.update({
      where: { id: ticketId },
      data: { priority },
    });
    await this.prisma.ticketEvent.create({
      data: {
        ticketId,
        kind: "PRIORITY_CHANGE",
        actorId,
        payload: { from: before.priority, to: priority },
      },
    });
    return updated;
  }

  async addNote(ticketId: string, tenantId: string, message: string, actorId: string) {
    const ticket = await this.prisma.ticket.findFirst({ where: { id: ticketId, tenantId } });
    if (!ticket) throw new NotFoundException("Ticket not found");
    return this.prisma.ticketEvent.create({
      data: { ticketId, kind: "NOTE", message, actorId },
    });
  }

  async createManual(
    tenantId: string,
    data: {
      customerId: string;
      serviceTypeId: string;
      title: string;
      conversationId?: string;
      priority?: TicketPriority;
      summaryEn?: string;
      summaryAr?: string;
    },
    actorId: string,
  ) {
    const [customer, serviceType, conversation] = await Promise.all([
      this.prisma.customer.findFirst({ where: { id: data.customerId, tenantId, deletedAt: null }, select: { id: true } }),
      this.prisma.serviceType.findFirst({ where: { id: data.serviceTypeId, tenantId }, select: { id: true } }),
      data.conversationId
        ? this.prisma.conversation.findFirst({
            where: { id: data.conversationId, tenantId, customerId: data.customerId },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);
    if (!customer) throw new BadRequestException("Invalid customer");
    if (!serviceType) throw new BadRequestException("Invalid service type");
    if (data.conversationId && !conversation) throw new BadRequestException("Invalid conversation");

    const reference = await this.makeReference(tenantId);
    const ticket = await this.prisma.ticket.create({
      data: {
        tenantId,
        reference,
        customerId: data.customerId,
        serviceTypeId: data.serviceTypeId,
        title: data.title,
        conversationId: data.conversationId,
        priority: (data.priority ?? "NORMAL") as TicketPriority,
        summaryEn: data.summaryEn,
        summaryAr: data.summaryAr,
        status: "DRAFT",
      },
    });
    await this.prisma.ticketEvent.create({
      data: { ticketId: ticket.id, kind: "NOTE", message: "Ticket created manually", actorId },
    });
    return ticket;
  }

  async patchTicket(
    id: string,
    tenantId: string,
    data: {
      title?: string;
      summaryEn?: string;
      summaryAr?: string;
      priority?: TicketPriority;
    },
    actorId: string,
  ) {
    const ticket = await this.prisma.ticket.findFirst({ where: { id, tenantId } });
    if (!ticket) throw new BadRequestException("Ticket not found");
    const updated = await this.prisma.ticket.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.summaryEn !== undefined ? { summaryEn: data.summaryEn } : {}),
        ...(data.summaryAr !== undefined ? { summaryAr: data.summaryAr } : {}),
        ...(data.priority ? { priority: data.priority as TicketPriority } : {}),
      },
    });
    return updated;
  }

  // ── Helpers ────────────────────────────────────────────────────────────

  private async makeReference(tenantId: string): Promise<string> {
    const today = new Date();
    const ymd = today.toISOString().slice(0, 10).replace(/-/g, "");
    const count = await this.prisma.ticket.count({
      where: {
        tenantId,
        createdAt: {
          gte: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
        },
      },
    });
    return `TCK-${ymd}-${String(count + 1).padStart(4, "0")}`;
  }

  private deriveTitle(code: string, data: Record<string, unknown>): string {
    const summary: string[] = [];
    if (data.restaurant_name) summary.push(String(data.restaurant_name));
    if (data.car_model || data.car_category) summary.push(String(data.car_model ?? data.car_category));
    if (data.destination_country) summary.push(String(data.destination_country));
    if (data.destination) summary.push(String(data.destination));
    if (data.event_name) summary.push(String(data.event_name));
    if (data.cuisine_type) summary.push(String(data.cuisine_type));
    if (data.treatment_type) summary.push(String(data.treatment_type));
    return summary.length > 0 ? summary.join(" — ") : code.replace(/_/g, " ");
  }

  private priorityFromSignals(
    response: AiServiceResponse,
    vipLevel: string,
  ): TicketPriority {
    if (response.customer_signals.urgency === "emergency") return "EMERGENCY";
    if (response.customer_signals.sentiment === "angry") return "URGENT";
    if (vipLevel === "PLATINUM") return "HIGH";
    if (vipLevel === "GOLD" || response.customer_signals.urgency === "high") return "HIGH";
    return "NORMAL";
  }
}
