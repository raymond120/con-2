import { Injectable, Logger } from "@nestjs/common";
import type { NotificationKind, OperatorRole } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { NotificationsService } from "./notifications.service";

/**
 * Thin emitter that fans a single domain event out to every operator that
 * should know about it (e.g. assigned operator + all admins/managers).
 *
 * Wraps NotificationsService.dispatch so the rest of the codebase never has
 * to think about who to address — they just describe what happened.
 *
 * All emit() helpers are best-effort: they swallow errors so that a missing
 * Notification row never breaks the originating business action.
 */
@Injectable()
export class NotificationEmitterService {
  private readonly log = new Logger(NotificationEmitterService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // ── Ticket lifecycle ──────────────────────────────────────────────────

  async onTicketTransition(args: {
    tenantId: string;
    ticketId: string;
    fromStatus: string;
    toStatus: string;
    actorId: string | null;
    reason?: string;
  }) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: args.ticketId },
      select: {
        id: true,
        reference: true,
        title: true,
        assignedOperatorId: true,
        tenantId: true,
      },
    });
    if (!ticket) return;

    const targets = await this.targetsForTicket(ticket.tenantId, ticket.assignedOperatorId);
    const kind: NotificationKind =
      args.toStatus === "ESCALATED"
        ? "ESCALATION"
        : args.toStatus === "DISPATCHED_TO_SUPPLIER"
          ? "TICKET_ASSIGNED"
          : "SYSTEM";

    const title = `Ticket ${ticket.reference}: ${args.toStatus}`;
    const body = ticket.title ? `“${ticket.title}” moved to ${args.toStatus}` : args.reason;
    const link = `/dashboard/tickets/${ticket.id}`;

    await this.fanOut(targets, args.actorId, {
      kind,
      title,
      body,
      link,
      payload: { ticketId: ticket.id, fromStatus: args.fromStatus, toStatus: args.toStatus },
    });
  }

  async onTicketAssigned(args: {
    tenantId: string;
    ticketId: string;
    operatorId: string | null;
    actorId: string | null;
  }) {
    if (!args.operatorId) return;
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: args.ticketId },
      select: { reference: true, title: true },
    });
    if (!ticket) return;
    await this.safeDispatch(args.operatorId, {
      kind: "TICKET_ASSIGNED",
      title: `Ticket ${ticket.reference} assigned to you`,
      body: ticket.title,
      link: `/dashboard/tickets/${args.ticketId}`,
      payload: { ticketId: args.ticketId },
    });
  }

  // ── Conversation escalation ──────────────────────────────────────────

  async onConversationEscalated(args: {
    tenantId: string;
    conversationId: string;
    reason?: string;
  }) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: args.conversationId },
      select: {
        id: true,
        currentOperatorId: true,
        customer: { select: { fullName: true, preferredName: true, phoneE164: true } },
      },
    });
    if (!conv) return;

    const targets = await this.targetsForOperators(args.tenantId, conv.currentOperatorId);
    const customerLabel =
      conv.customer.preferredName ?? conv.customer.fullName ?? conv.customer.phoneE164;

    await this.fanOut(targets, null, {
      kind: "ESCALATION",
      title: `Escalation: ${customerLabel}`,
      body: args.reason ?? "AI handed this conversation off to a human.",
      link: `/dashboard/conversations/${conv.id}`,
      payload: { conversationId: conv.id, reason: args.reason ?? null },
    });
  }

  // ── Supplier actions ─────────────────────────────────────────────────

  async onSupplierAction(args: {
    tenantId: string;
    ticketId: string;
    supplierId: string;
    action: "ACCEPTED" | "REJECTED" | "QUOTED" | "STATUS_CHANGED";
    detail?: string;
  }) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: args.ticketId },
      select: { reference: true, title: true, assignedOperatorId: true, tenantId: true },
    });
    if (!ticket) return;
    const targets = await this.targetsForTicket(ticket.tenantId, ticket.assignedOperatorId);
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: args.supplierId },
      select: { name: true },
    });

    await this.fanOut(targets, null, {
      kind: "SUPPLIER_RESPONSE",
      title: `${supplier?.name ?? "Supplier"} ${args.action.toLowerCase()} ${ticket.reference}`,
      body: args.detail ?? ticket.title ?? undefined,
      link: `/dashboard/tickets/${args.ticketId}`,
      payload: { ticketId: args.ticketId, supplierId: args.supplierId, action: args.action },
    });
  }

  // ── Payment events ───────────────────────────────────────────────────

  async onPaymentEvent(args: {
    tenantId: string;
    ticketId: string;
    status: "INITIATED" | "SUCCEEDED" | "FAILED" | "REFUNDED";
    amountQar?: number;
  }) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: args.ticketId },
      select: { reference: true, assignedOperatorId: true, tenantId: true },
    });
    if (!ticket) return;
    const targets = await this.targetsForTicket(ticket.tenantId, ticket.assignedOperatorId);
    await this.fanOut(targets, null, {
      kind: "TRANSACTION",
      title: `Payment ${args.status.toLowerCase()} · ${ticket.reference}`,
      body: args.amountQar !== undefined ? `${args.amountQar.toFixed(2)} QAR` : undefined,
      link: `/dashboard/tickets/${args.ticketId}`,
      payload: { ticketId: args.ticketId, status: args.status, amountQar: args.amountQar ?? null },
    });
  }

  // ── SLA breach (called from BullMQ processor) ────────────────────────

  async onSlaBreach(args: { tenantId: string; ticketId: string }) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: args.ticketId },
      select: { reference: true, title: true, assignedOperatorId: true, tenantId: true },
    });
    if (!ticket) return;
    const operatorTargets = ticket.assignedOperatorId
      ? [ticket.assignedOperatorId]
      : [];
    const managerTargets = await this.prisma.operator.findMany({
      where: {
        tenantId: ticket.tenantId,
        role: { in: ["ADMIN", "MANAGER"] as OperatorRole[] },
        status: "ACTIVE",
      },
      select: { id: true },
    });
    const targets = Array.from(
      new Set([...operatorTargets, ...managerTargets.map((m) => m.id)]),
    );

    await this.fanOut(targets, null, {
      kind: "TICKET_OVERDUE",
      title: `SLA breach · ${ticket.reference}`,
      body: ticket.title ?? "Response SLA missed",
      link: `/dashboard/tickets/${args.ticketId}`,
      payload: { ticketId: args.ticketId },
    });
  }

  // ── Targeting helpers ────────────────────────────────────────────────

  private async targetsForTicket(
    tenantId: string,
    assignedOperatorId: string | null,
  ): Promise<string[]> {
    if (assignedOperatorId) return [assignedOperatorId];
    const managers = await this.prisma.operator.findMany({
      where: {
        tenantId,
        role: { in: ["ADMIN", "MANAGER", "SUPPLIER_COORDINATOR"] as OperatorRole[] },
        status: "ACTIVE",
      },
      select: { id: true },
    });
    return managers.map((m) => m.id);
  }

  private async targetsForOperators(
    tenantId: string,
    currentOperatorId: string | null,
  ): Promise<string[]> {
    if (currentOperatorId) return [currentOperatorId];
    const all = await this.prisma.operator.findMany({
      where: {
        tenantId,
        role: { in: ["ADMIN", "MANAGER", "OPERATOR"] as OperatorRole[] },
        status: "ACTIVE",
      },
      select: { id: true },
    });
    return all.map((o) => o.id);
  }

  private async fanOut(
    operatorIds: string[],
    actorId: string | null,
    payload: {
      kind: NotificationKind;
      title: string;
      body?: string;
      link?: string;
      payload?: Record<string, unknown>;
    },
  ) {
    const unique = Array.from(new Set(operatorIds.filter(Boolean)));
    for (const operatorId of unique) {
      if (operatorId === actorId) continue; // never notify the actor about their own action
      await this.safeDispatch(operatorId, payload);
    }
  }

  private async safeDispatch(
    operatorId: string,
    payload: {
      kind: NotificationKind;
      title: string;
      body?: string;
      link?: string;
      payload?: Record<string, unknown>;
    },
  ) {
    try {
      await this.notifications.dispatch({
        operatorId,
        kind: payload.kind,
        title: payload.title,
        body: payload.body,
        link: payload.link,
        payload: payload.payload,
      });
    } catch (err) {
      this.log.warn(
        `Notification dispatch failed for operator=${operatorId} kind=${payload.kind}: ${(err as Error).message}`,
      );
    }
  }
}
