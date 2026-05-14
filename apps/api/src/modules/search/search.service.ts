import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(tenantId: string, q: string) {
    if (!q || q.trim().length < 2) return { customers: [], tickets: [], conversations: [] };

    const query = q.trim();

    const [customers, tickets, conversations] = await Promise.all([
      this.prisma.customer.findMany({
        where: {
          tenantId,
          deletedAt: null,
          OR: [
            { fullName: { contains: query, mode: "insensitive" } },
            { preferredName: { contains: query, mode: "insensitive" } },
            { phoneE164: { contains: query } },
            { email: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 10,
        select: { id: true, fullName: true, preferredName: true, phoneE164: true, vipLevel: true },
      }),

      this.prisma.ticket.findMany({
        where: {
          tenantId,
          OR: [
            { reference: { contains: query, mode: "insensitive" } },
            { title: { contains: query, mode: "insensitive" } },
            { summaryEn: { contains: query, mode: "insensitive" } },
            { summaryAr: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 10,
        select: { id: true, reference: true, title: true, status: true, priority: true, createdAt: true },
      }),

      this.prisma.conversation.findMany({
        where: {
          tenantId,
          customer: {
            OR: [
              { fullName: { contains: query, mode: "insensitive" } },
              { phoneE164: { contains: query } },
            ],
          },
        },
        take: 5,
        select: {
          id: true,
          status: true,
          lastMessageAt: true,
          customer: { select: { id: true, fullName: true, phoneE164: true } },
        },
      }),
    ]);

    return { customers, tickets, conversations };
  }
}
