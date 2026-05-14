import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Language, VipLevel } from "@conserige/shared";

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async upsertByPhone(args: {
    tenantId: string;
    phoneE164: string;
    contactName?: string | null;
    languageHint?: Language | null;
  }) {
    return this.prisma.customer.upsert({
      where: {
        tenantId_phoneE164: { tenantId: args.tenantId, phoneE164: args.phoneE164 },
      },
      update: {
        fullName: args.contactName ?? undefined,
        ...(args.languageHint ? { language: args.languageHint } : {}),
      },
      create: {
        tenantId: args.tenantId,
        phoneE164: args.phoneE164,
        fullName: args.contactName ?? null,
        language: args.languageHint ?? "ar",
        vipLevel: "REGULAR",
      },
    });
  }

  list(args: { tenantId: string; vipLevel?: VipLevel; q?: string; page?: number; pageSize?: number }) {
    const page = args.page ?? 1;
    const pageSize = Math.min(args.pageSize ?? 50, 200);
    return this.prisma.customer.findMany({
      where: {
        tenantId: args.tenantId,
        deletedAt: null,
        ...(args.vipLevel ? { vipLevel: args.vipLevel } : {}),
        ...(args.q
          ? {
              OR: [
                { fullName: { contains: args.q, mode: "insensitive" as const } },
                { preferredName: { contains: args.q, mode: "insensitive" as const } },
                { phoneE164: { contains: args.q } },
              ],
            }
          : {}),
      },
      orderBy: [{ vipLevel: "desc" }, { lastOrderAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
  }

  get(id: string) {
    return this.prisma.customer.findUniqueOrThrow({
      where: { id },
      include: {
        conversations: { take: 5, orderBy: { lastMessageAt: "desc" } },
        tickets: { take: 20, orderBy: { createdAt: "desc" }, include: { serviceType: true } },
        customerNotes: {
          take: 50,
          orderBy: { createdAt: "desc" },
          include: { author: { select: { id: true, fullName: true, avatarUrl: true } } },
        },
      },
    });
  }

  create(tenantId: string, data: {
    phoneE164: string;
    fullName?: string;
    preferredName?: string;
    email?: string;
    language?: string;
    vipLevel?: string;
    city?: string;
    nationality?: string;
  }) {
    return this.prisma.customer.create({
      data: {
        tenantId,
        phoneE164: data.phoneE164,
        fullName: data.fullName,
        preferredName: data.preferredName,
        email: data.email,
        language: (data.language ?? "ar") as Language,
        vipLevel: (data.vipLevel ?? "REGULAR") as VipLevel,
        city: data.city,
        nationality: data.nationality,
      },
    });
  }

  update(id: string, tenantId: string, data: {
    fullName?: string;
    preferredName?: string;
    email?: string;
    language?: string;
    vipLevel?: string;
    status?: string;
    city?: string;
    nationality?: string;
  }) {
    return this.prisma.customer.updateMany({
      where: { id, tenantId },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.preferredName !== undefined ? { preferredName: data.preferredName } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.language ? { language: data.language as Language } : {}),
        ...(data.vipLevel ? { vipLevel: data.vipLevel as VipLevel } : {}),
        ...(data.status ? { status: data.status as any } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.nationality !== undefined ? { nationality: data.nationality } : {}),
      },
    });
  }

  addNote(customerId: string, authorId: string, body: string) {
    return this.prisma.customerNote.create({
      data: { customerId, authorId, body },
      include: { author: { select: { id: true, fullName: true, avatarUrl: true } } },
    });
  }

  getNotes(customerId: string) {
    return this.prisma.customerNote.findMany({
      where: { customerId },
      orderBy: { createdAt: "desc" },
      include: { author: { select: { id: true, fullName: true, avatarUrl: true } } },
    });
  }
}
