import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { PrismaService } from "../prisma/prisma.service";
import { NotificationEmitterService } from "../modules/notifications/notification-emitter.service";
import { QUEUE_NAMES } from "../queues/queue.module";

export interface SlaJob {
  /**
   * If `ticketId` is set, this is a single-ticket reminder (scheduled at
   * SLA expiry time). Otherwise this is the periodic sweep (every 5min)
   * that finds any overdue tickets and emits notifications for them.
   */
  ticketId?: string;
}

/**
 * Watches the `tickets.sla` BullMQ queue. Two modes:
 *  - Periodic sweep: finds tickets whose `responseSlaAt` is in the past and
 *    are still in an open status — emits a TICKET_OVERDUE notification.
 *  - One-shot: receives a `ticketId` (e.g. enqueued by an upstream handler)
 *    and emits the same notification for that ticket only.
 *
 * The processor is idempotent on `slaBreachedAt`: it only emits once per
 * ticket per breach window.
 */
@Processor(QUEUE_NAMES.TICKETS_SLA, { concurrency: 2 })
export class SlaProcessor extends WorkerHost {
  private readonly log = new Logger(SlaProcessor.name);

  private static readonly OPEN_STATUSES = [
    "DRAFT",
    "INFO_GATHERING",
    "READY_TO_DISPATCH",
    "QUOTED",
    "AWAITING_PAYMENT",
    "PAID",
    "DISPATCHED_TO_SUPPLIER",
    "IN_PROGRESS",
    "AWAITING_CONFIRMATION",
    "ESCALATED",
    "BLOCKED",
  ] as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: NotificationEmitterService,
  ) {
    super();
  }

  async process(job: Job<SlaJob>): Promise<void> {
    if (job.data.ticketId) {
      await this.handleSingle(job.data.ticketId);
      return;
    }
    await this.handleSweep();
  }

  private async handleSingle(ticketId: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      select: {
        id: true,
        tenantId: true,
        status: true,
        responseSlaAt: true,
        slaBreachedAt: true,
      },
    });
    if (!ticket) return;
    if (ticket.slaBreachedAt) return; // already notified
    if (!ticket.responseSlaAt || ticket.responseSlaAt > new Date()) return;
    if (!SlaProcessor.OPEN_STATUSES.includes(ticket.status as never)) return;

    await this.markBreached(ticket.id);
    await this.notifier.onSlaBreach({
      tenantId: ticket.tenantId,
      ticketId: ticket.id,
    });
  }

  private async handleSweep() {
    const now = new Date();
    const overdue = await this.prisma.ticket.findMany({
      where: {
        responseSlaAt: { lt: now },
        slaBreachedAt: null,
        status: { in: SlaProcessor.OPEN_STATUSES as unknown as string[] as any },
      },
      select: { id: true, tenantId: true },
      take: 100,
    });
    if (overdue.length === 0) return;

    this.log.log(`SLA sweep: ${overdue.length} ticket(s) overdue`);
    for (const t of overdue) {
      await this.markBreached(t.id);
      await this.notifier.onSlaBreach({ tenantId: t.tenantId, ticketId: t.id });
    }
  }

  private async markBreached(ticketId: string) {
    try {
      await this.prisma.ticket.update({
        where: { id: ticketId },
        data: { slaBreachedAt: new Date() },
      });
    } catch (e) {
      this.log.warn(`Could not mark ticket ${ticketId} breached: ${(e as Error).message}`);
    }
  }
}
