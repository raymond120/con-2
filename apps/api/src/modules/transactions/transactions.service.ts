import { Injectable, NotFoundException, ForbiddenException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Prisma } from "@prisma/client";

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  list(args: { tenantId: string; ticketId?: string; customerId?: string; page?: number; pageSize?: number }) {
    const page = args.page ?? 1;
    const pageSize = Math.min(args.pageSize ?? 50, 200);
    return this.prisma.transaction.findMany({
      where: {
        tenantId: args.tenantId,
        ...(args.ticketId ? { ticketId: args.ticketId } : {}),
        ...(args.customerId ? { customerId: args.customerId } : {}),
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        customer: { select: { id: true, fullName: true, phoneE164: true } },
        ticket: { select: { id: true, reference: true, title: true } },
      },
    });
  }

  get(tenantId: string, id: string) {
    return this.prisma.transaction.findFirstOrThrow({
      where: { tenantId, id },
      include: {
        customer: { select: { id: true, fullName: true, phoneE164: true } },
        ticket: { select: { id: true, reference: true, title: true } },
      },
    });
  }

  async create(tenantId: string, data: {
    ticketId?: string;
    customerId?: string;
    supplierId?: string;
    kind: string;
    amountQar: number;
    currency?: string;
    externalRef?: string;
    description?: string;
  }) {
    return this.prisma.transaction.create({
      data: {
        tenantId,
        ticketId: data.ticketId,
        customerId: data.customerId,
        supplierId: data.supplierId,
        kind: data.kind as any,
        status: "PENDING",
        amountQar: new Prisma.Decimal(data.amountQar),
        currency: data.currency ?? "QAR",
        externalRef: data.externalRef,
        description: data.description,
      },
    });
  }

  async refund(tenantId: string, id: string, reason?: string) {
    const tx = await this.prisma.transaction.findFirstOrThrow({ where: { tenantId, id } });
    if (tx.status === "REFUNDED") throw new ForbiddenException("Already refunded");

    await this.prisma.transaction.update({
      where: { id },
      data: { status: "REFUNDED", processedAt: new Date() },
    });

    return this.prisma.transaction.create({
      data: {
        tenantId,
        ticketId: tx.ticketId,
        customerId: tx.customerId,
        kind: "REFUND",
        status: "PAID",
        amountQar: tx.amountQar.negated(),
        currency: tx.currency,
        description: reason ?? `Refund for transaction ${id}`,
        processedAt: new Date(),
      },
    });
  }
}
