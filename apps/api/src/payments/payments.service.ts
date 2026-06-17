import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { TicketsService } from "../modules/tickets/tickets.service";
import { NotificationEmitterService } from "../modules/notifications/notification-emitter.service";
import { PaymentRouter } from "./payment-router";
import { AuditService } from "../modules/audit/audit.service";
import {
  PaymentNotConfiguredError,
  type WebhookEvent,
} from "./payment-provider.interface";

/**
 * Orchestrates the customer-facing payment flow.
 *
 * - `createCheckout(ticketId)`: ensures the ticket is eligible, calls the
 *   configured provider, persists a `PaymentSession`, and transitions
 *   the ticket from READY_TO_DISPATCH → AWAITING_PAYMENT.
 * - `handleWebhook(provider, payload, signature)`: verifies the event,
 *   marks the session, writes a Transaction row, transitions the ticket
 *   to PAID, and emits notifications.
 */
@Injectable()
export class PaymentsService {
  private readonly log = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tickets: TicketsService,
    private readonly notifier: NotificationEmitterService,
    private readonly router: PaymentRouter,
    private readonly audit: AuditService,
  ) {}

  status() {
    const active = this.router.active();
    return {
      active: active ? { id: active.id, label: active.label } : null,
      available: this.router.available(),
    };
  }

  async createCheckout(args: {
    ticketId: string;
    actorId: string | null;
    returnUrl: string;
  }) {
    const provider = this.router.active();
    if (!provider) {
      throw new PaymentNotConfiguredError(
        process.env.PAYMENT_PROVIDER ?? "(none)",
      );
    }

    const ticket = await this.prisma.ticket.findUnique({
      where: { id: args.ticketId },
      include: { customer: true, serviceType: true },
    });
    if (!ticket) throw new NotFoundException("Ticket not found");
    if (!["READY_TO_DISPATCH", "QUOTED"].includes(ticket.status)) {
      throw new BadRequestException(
        `Cannot start checkout for a ticket in status ${ticket.status}`,
      );
    }
    const amountQar = Number(ticket.estimatedValueQar ?? 0);
    if (!Number.isFinite(amountQar) || amountQar <= 0) {
      throw new BadRequestException(
        "Ticket has no estimated value — cannot create a checkout session",
      );
    }

    const checkout = await provider.createCheckout({
      ticketId: ticket.id,
      customerId: ticket.customerId,
      amountQar,
      tenantId: ticket.tenantId,
      returnUrl: args.returnUrl,
      description: ticket.title,
    });

    const session = await this.prisma.paymentSession.create({
      data: {
        tenantId: ticket.tenantId,
        ticketId: ticket.id,
        customerId: ticket.customerId,
        provider: provider.id,
        providerRef: checkout.providerRef,
        amountQar: new Prisma.Decimal(amountQar),
        redirectUrl: checkout.redirectUrl,
        metadata: { description: ticket.title } as Prisma.InputJsonValue,
      },
    });

    if (ticket.status !== "AWAITING_PAYMENT") {
      const desired = ticket.status === "QUOTED" ? "AWAITING_PAYMENT" : "AWAITING_PAYMENT";
      await this.tickets
        .transition(ticket.id, ticket.tenantId, desired as never, {
          actorId: args.actorId,
          reason: `Checkout opened via ${provider.label}`,
        })
        .catch(async (e) => {
          // If the state machine refuses, walk through QUOTED first.
          if (ticket.status === "READY_TO_DISPATCH") {
            try {
              await this.tickets.transition(ticket.id, ticket.tenantId, "QUOTED" as never, {
                actorId: args.actorId,
                reason: "Auto-quote (checkout opened from estimated value)",
              });
              await this.tickets.transition(ticket.id, ticket.tenantId, "AWAITING_PAYMENT" as never, {
                actorId: args.actorId,
                reason: `Checkout opened via ${provider.label}`,
              });
            } catch (e2) {
              this.log.warn(
                `Could not advance ticket to AWAITING_PAYMENT: ${(e2 as Error).message}`,
              );
            }
          } else {
            this.log.warn(`Could not transition ticket: ${(e as Error).message}`);
          }
        });
    }

    void this.notifier.onPaymentEvent({
      tenantId: ticket.tenantId,
      ticketId: ticket.id,
      status: "INITIATED",
      amountQar,
    });

    return {
      sessionId: session.id,
      provider: provider.id,
      redirectUrl: checkout.redirectUrl,
      providerRef: checkout.providerRef,
    };
  }

  async handleWebhook(args: {
    providerId: string;
    payload: unknown;
    signature?: string;
  }) {
    const provider = this.router.byId(args.providerId);
    let event: WebhookEvent;
    try {
      event = await provider.handleWebhook(args.payload, args.signature);
    } catch (e) {
      this.log.warn(`Webhook verification failed (${provider.id}): ${(e as Error).message}`);
      throw new BadRequestException("Invalid webhook signature or payload");
    }

    const session = await this.prisma.paymentSession.findFirst({
      where: { provider: provider.id, providerRef: event.providerRef },
    });
    if (!session) {
      this.log.warn(`Webhook for unknown session ref=${event.providerRef}`);
      return { ok: true, ignored: true };
    }

    if (event.status === "succeeded" && session.status !== "SUCCEEDED") {
      await this.markSucceeded(session.id);
    } else if (event.status === "failed" && session.status !== "FAILED") {
      await this.markFailed(session.id);
    } else if (event.status === "cancelled" && session.status !== "FAILED") {
      await this.markFailed(session.id, "cancelled by customer");
    }

    return { ok: true };
  }

  // ── Internal state transitions ───────────────────────────────────────

  private async markSucceeded(sessionId: string) {
    const session = await this.prisma.paymentSession.findUniqueOrThrow({
      where: { id: sessionId },
      include: { ticket: true },
    });
    if (session.status === "SUCCEEDED") return;

    await this.prisma.$transaction(async (tx) => {
      await tx.paymentSession.update({
        where: { id: sessionId },
        data: { status: "SUCCEEDED", completedAt: new Date() },
      });
      await tx.transaction.create({
        data: {
          tenantId: session.tenantId,
          ticketId: session.ticketId,
          customerId: session.customerId,
          kind: "CLIENT_CHARGE",
          status: "PAID",
          amountQar: session.amountQar,
          externalRef: session.providerRef,
          description: `Payment via ${session.provider}`,
          metadata: { sessionId } as Prisma.InputJsonValue,
          processedAt: new Date(),
        },
      });
      await this.audit.recordWithClient(tx as any, {
        tenantId: session.tenantId,
        action: "PAYMENT_SUCCEEDED",
        subjectType: "payment_session",
        subjectId: sessionId,
        after: {
          ticketId: session.ticketId,
          amountQar: Number(session.amountQar),
          provider: session.provider,
        },
      });
    });

    if (["AWAITING_PAYMENT", "QUOTED", "READY_TO_DISPATCH"].includes(session.ticket.status)) {
      await this.tickets
        .transition(session.ticketId, session.tenantId, "PAID" as never, {
          actorId: null,
          reason: "Payment captured via webhook",
        })
        .catch((e) => this.log.warn(`Could not transition to PAID: ${(e as Error).message}`));
    }

    void this.notifier.onPaymentEvent({
      tenantId: session.tenantId,
      ticketId: session.ticketId,
      status: "SUCCEEDED",
      amountQar: Number(session.amountQar),
    });
  }

  private async markFailed(sessionId: string, reason?: string) {
    const session = await this.prisma.paymentSession.findUniqueOrThrow({
      where: { id: sessionId },
    });
    await this.prisma.paymentSession.update({
      where: { id: sessionId },
      data: { status: "FAILED", completedAt: new Date() },
    });
    await this.audit.record({
      tenantId: session.tenantId,
      action: "PAYMENT_FAILED",
      subjectType: "payment_session",
      subjectId: sessionId,
      reason,
    });
    void this.notifier.onPaymentEvent({
      tenantId: session.tenantId,
      ticketId: session.ticketId,
      status: "FAILED",
      amountQar: Number(session.amountQar),
    });
  }
}
