import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(tenantId: string) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [tickets24h, completed24h, escalations24h, aiCalls24h, aiFails24h] = await Promise.all([
      this.prisma.ticket.count({ where: { tenantId, createdAt: { gte: since } } }),
      this.prisma.ticket.count({
        where: { tenantId, status: "COMPLETED", completedAt: { gte: since } },
      }),
      this.prisma.aiLog.count({
        where: { tenantId, outcome: "ESCALATED", createdAt: { gte: since } },
      }),
      this.prisma.aiLog.count({ where: { tenantId, createdAt: { gte: since } } }),
      this.prisma.aiLog.count({
        where: { tenantId, outcome: { in: ["FAILED_PARSE", "REFUSED", "TIMEOUT", "UPSTREAM_ERROR"] }, createdAt: { gte: since } },
      }),
    ]);

    const automationRate = aiCalls24h > 0 ? 1 - escalations24h / aiCalls24h : 0;
    const failRate = aiCalls24h > 0 ? aiFails24h / aiCalls24h : 0;

    return {
      tickets24h,
      completed24h,
      escalations24h,
      aiCalls24h,
      aiFails24h,
      aiAutomationRate: Number(automationRate.toFixed(3)),
      aiFailRate: Number(failRate.toFixed(3)),
    };
  }

  async ticketsByStatus(tenantId: string) {
    const rows = await this.prisma.ticket.groupBy({
      by: ["status"],
      where: { tenantId },
      _count: { _all: true },
    });
    return rows.map((r) => ({ status: r.status, count: r._count._all }));
  }

  async revenueByService(tenantId: string) {
    const rows = await this.prisma.ticket.groupBy({
      by: ["serviceTypeId"],
      where: { tenantId, status: "COMPLETED" },
      _sum: { finalValueQar: true, marginQar: true },
      _count: { _all: true },
    });
    const services = await this.prisma.serviceType.findMany({
      where: { tenantId, id: { in: rows.map((r) => r.serviceTypeId) } },
    });
    const map = new Map(services.map((s) => [s.id, s]));
    return rows.map((r) => ({
      service: map.get(r.serviceTypeId)?.nameEn ?? "Unknown",
      code: map.get(r.serviceTypeId)?.code ?? "",
      tickets: r._count._all,
      revenueQar: Number(r._sum.finalValueQar ?? 0),
      marginQar: Number(r._sum.marginQar ?? 0),
    }));
  }
}
