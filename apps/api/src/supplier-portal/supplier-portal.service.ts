import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { TicketsService } from "../modules/tickets/tickets.service";
import { NotificationEmitterService } from "../modules/notifications/notification-emitter.service";

/**
 * Endpoints called from the SUPPLIER portal (cg_supplier JWT).
 *
 * Every read and write here is double-scoped: by tenantId AND by
 * supplierId from the JWT. A supplier user must NEVER see another
 * supplier's assignments — every mismatch is a 403 + audit log row.
 */
@Injectable()
export class SupplierPortalService {
  private readonly log = new Logger(SupplierPortalService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tickets: TicketsService,
    private readonly notifier: NotificationEmitterService,
  ) {}

  /**
   * List the supplier's own assignments. Status filter is optional;
   * default returns INVITED + RESPONDED + ACCEPTED + CONFIRMED (the
   * "active" set) so the dashboard isn't drowned in completed jobs.
   */
  async listAssignments(args: {
    tenantId: string;
    supplierId: string;
    status?: string;
    includeArchived?: boolean;
  }) {
    const baseStatus = args.status
      ? { status: args.status as any }
      : args.includeArchived
        ? {}
        : { status: { in: ["INVITED", "RESPONDED", "ACCEPTED", "CONFIRMED"] as any } };

    return this.prisma.supplierAssignment.findMany({
      where: {
        supplierId: args.supplierId,
        ticket: { tenantId: args.tenantId },
        ...baseStatus,
      },
      include: {
        ticket: {
          select: {
            id: true,
            reference: true,
            title: true,
            status: true,
            priority: true,
            extractedData: true,
            createdAt: true,
            responseSlaAt: true,
            estimatedValueQar: true,
            serviceType: { select: { code: true, nameEn: true, nameAr: true } },
            customer: {
              select: {
                // Privacy: do NOT expose full phone number to suppliers
                // until they accept the job. Only first name + initial.
                preferredName: true,
                vipLevel: true,
              },
            },
          },
        },
      },
      orderBy: [
        { status: "asc" },
        { invitedAt: "desc" },
      ],
      take: 200,
    });
  }

  async getAssignment(args: {
    tenantId: string;
    supplierId: string;
    supplierUserId?: string;
    assignmentId: string;
  }) {
    const a = await this.prisma.supplierAssignment.findUnique({
      where: { id: args.assignmentId },
      include: {
        ticket: {
          include: {
            serviceType: true,
            customer: {
              select: {
                preferredName: true,
                fullName: true,
                phoneE164: true,
                vipLevel: true,
                language: true,
              },
            },
          },
        },
      },
    });
    if (!a) throw new NotFoundException("Assignment not found");
    if (a.ticket.tenantId !== args.tenantId || a.supplierId !== args.supplierId) {
      await this.auditUnauthorized(
        { tenantId: args.tenantId, supplierUserId: args.supplierUserId ?? "(unknown)" },
        "supplier_assignment",
        args.assignmentId,
      );
      throw new ForbiddenException("Not your assignment");
    }
    // Privacy: hide full phone until the supplier has ACCEPTED the job.
    const accepted = ["ACCEPTED", "CONFIRMED", "COMPLETED"].includes(a.status);
    if (!accepted && a.ticket.customer) {
      a.ticket.customer.phoneE164 = "" as unknown as string;
      a.ticket.customer.fullName = a.ticket.customer.preferredName ?? "Customer";
    }
    return a;
  }

  async accept(args: {
    tenantId: string;
    supplierId: string;
    supplierUserId: string;
    assignmentId: string;
  }) {
    return this.transitionAssignment({
      ...args,
      to: "ACCEPTED",
      audit: "SUPPLIER_ACCEPT",
    });
  }

  async reject(args: {
    tenantId: string;
    supplierId: string;
    supplierUserId: string;
    assignmentId: string;
    reason?: string;
  }) {
    return this.transitionAssignment({
      ...args,
      to: "REJECTED",
      audit: "SUPPLIER_REJECT",
      reason: args.reason,
    });
  }

  async quote(args: {
    tenantId: string;
    supplierId: string;
    supplierUserId: string;
    assignmentId: string;
    amountQar: number;
    notes?: string;
  }) {
    if (!Number.isFinite(args.amountQar) || args.amountQar <= 0) {
      throw new BadRequestException("amountQar must be > 0");
    }
    const a = await this.prisma.supplierAssignment.findUnique({
      where: { id: args.assignmentId },
      include: { ticket: true },
    });
    if (!a) throw new NotFoundException("Assignment not found");
    if (a.ticket.tenantId !== args.tenantId || a.supplierId !== args.supplierId) {
      await this.auditUnauthorized(args, "supplier_assignment", args.assignmentId);
      throw new ForbiddenException("Not your assignment");
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const upd = await tx.supplierAssignment.update({
        where: { id: args.assignmentId },
        data: {
          quotedPriceQar: new Prisma.Decimal(args.amountQar),
          notes: args.notes ?? a.notes,
          // Mark RESPONDED so the operator dashboard can sort by activity.
          status: a.status === "INVITED" ? "RESPONDED" : a.status,
          respondedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          tenantId: args.tenantId,
          actorId: null,
          action: "SUPPLIER_QUOTE",
          subjectType: "supplier_assignment",
          subjectId: args.assignmentId,
          after: { amountQar: args.amountQar, notes: args.notes },
        },
      });
      return upd;
    });

    if (a.ticket.status === "READY_TO_DISPATCH") {
      await this.tickets
        .transition(a.ticketId, "QUOTED", {
          actorId: null,
          reason: `Supplier quote: ${args.amountQar} QAR`,
        })
        .catch((e) => this.log.warn(`Could not auto-transition to QUOTED: ${(e as Error).message}`));
    }

    void this.notifier.onSupplierAction({
      tenantId: args.tenantId,
      ticketId: a.ticketId,
      supplierId: args.supplierId,
      action: "QUOTED",
      detail: `Quote: ${args.amountQar.toFixed(2)} QAR${args.notes ? ` — ${args.notes}` : ""}`,
    });

    return updated;
  }

  async setStatus(args: {
    tenantId: string;
    supplierId: string;
    supplierUserId: string;
    assignmentId: string;
    to: "IN_PROGRESS" | "COMPLETED";
  }) {
    const a = await this.prisma.supplierAssignment.findUnique({
      where: { id: args.assignmentId },
      include: { ticket: true },
    });
    if (!a) throw new NotFoundException("Assignment not found");
    if (a.ticket.tenantId !== args.tenantId || a.supplierId !== args.supplierId) {
      await this.auditUnauthorized(args, "supplier_assignment", args.assignmentId);
      throw new ForbiddenException("Not your assignment");
    }
    if (a.status !== "ACCEPTED" && a.status !== "CONFIRMED") {
      throw new BadRequestException(
        "Cannot update status before the assignment is ACCEPTED",
      );
    }

    const updated = await this.prisma.supplierAssignment.update({
      where: { id: args.assignmentId },
      data: {
        ...(args.to === "COMPLETED" ? { status: "COMPLETED", completedAt: new Date() } : {}),
      },
    });

    // Reflect on the ticket too — the operator dashboard relies on
    // ticket.status to drive the kanban.
    if (args.to === "IN_PROGRESS" && ["DISPATCHED_TO_SUPPLIER", "PAID"].includes(a.ticket.status)) {
      await this.tickets
        .transition(a.ticketId, "IN_PROGRESS", {
          actorId: null,
          reason: "Supplier started the job",
        })
        .catch((e) =>
          this.log.warn(`Could not advance ticket to IN_PROGRESS: ${(e as Error).message}`),
        );
    }
    if (args.to === "COMPLETED") {
      await this.tickets
        .transition(a.ticketId, "AWAITING_CONFIRMATION", {
          actorId: null,
          reason: "Supplier marked job complete; awaiting concierge sign-off",
        })
        .catch((e) =>
          this.log.warn(
            `Could not advance ticket to AWAITING_CONFIRMATION: ${(e as Error).message}`,
          ),
        );
    }

    void this.notifier.onSupplierAction({
      tenantId: args.tenantId,
      ticketId: a.ticketId,
      supplierId: args.supplierId,
      action: "STATUS_CHANGED",
      detail: `Supplier set status to ${args.to}`,
    });

    return updated;
  }

  /**
   * Read-only payout ledger for the supplier — only SUPPLIER_PAYOUT entries
   * scoped to this supplier are returned.
   */
  async listPayouts(args: { tenantId: string; supplierId: string }) {
    return this.prisma.transaction.findMany({
      where: {
        tenantId: args.tenantId,
        supplierId: args.supplierId,
        kind: "SUPPLIER_PAYOUT",
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  // ───── helpers ──────────────────────────────────────────────────────

  private async transitionAssignment(args: {
    tenantId: string;
    supplierId: string;
    supplierUserId: string;
    assignmentId: string;
    to: "ACCEPTED" | "REJECTED";
    audit: "SUPPLIER_ACCEPT" | "SUPPLIER_REJECT";
    reason?: string;
  }) {
    const a = await this.prisma.supplierAssignment.findUnique({
      where: { id: args.assignmentId },
      include: { ticket: true },
    });
    if (!a) throw new NotFoundException("Assignment not found");
    if (a.ticket.tenantId !== args.tenantId || a.supplierId !== args.supplierId) {
      await this.auditUnauthorized(args, "supplier_assignment", args.assignmentId);
      throw new ForbiddenException("Not your assignment");
    }
    if (!["INVITED", "RESPONDED"].includes(a.status)) {
      throw new BadRequestException(
        `Cannot ${args.to.toLowerCase()} an assignment in status ${a.status}`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const upd = await tx.supplierAssignment.update({
        where: { id: args.assignmentId },
        data: {
          status: args.to as any,
          respondedAt: new Date(),
          notes: args.reason ?? a.notes,
        },
      });
      await tx.auditLog.create({
        data: {
          tenantId: args.tenantId,
          actorId: null,
          action: args.audit,
          subjectType: "supplier_assignment",
          subjectId: args.assignmentId,
          reason: args.reason,
          after: { status: args.to, by: args.supplierUserId },
        },
      });
      return upd;
    });

    void this.notifier.onSupplierAction({
      tenantId: args.tenantId,
      ticketId: a.ticketId,
      supplierId: args.supplierId,
      action: args.to as "ACCEPTED" | "REJECTED",
      detail: args.reason,
    });

    return updated;
  }

  private async auditUnauthorized(
    args: { tenantId: string; supplierUserId: string },
    subjectType: string,
    subjectId: string,
  ) {
    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: args.tenantId,
          actorId: null,
          action: "UNAUTHORIZED_ACCESS",
          subjectType,
          subjectId,
          reason: `supplier user ${args.supplierUserId} attempted cross-supplier access`,
        },
      });
    } catch (e) {
      this.log.warn(`Failed to write UNAUTHORIZED_ACCESS audit row: ${(e as Error).message}`);
    }
  }
}
