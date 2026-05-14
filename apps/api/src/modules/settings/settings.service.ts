import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Prisma } from "@prisma/client";

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(tenantId: string) {
    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: {
        id: true,
        slug: true,
        name: true,
        brandName: true,
        brandLocale: true,
        whatsappPhoneNumberId: true,
        config: true,
      },
    });
    return tenant;
  }

  async patch(tenantId: string, data: {
    name?: string;
    brandName?: string;
    brandLocale?: string;
    whatsappPhoneNumberId?: string;
    config?: Record<string, unknown>;
  }) {
    const updateData: Prisma.TenantUpdateInput = {};
    if (data.name !== undefined) updateData.name = data.name;
    if (data.brandName !== undefined) updateData.brandName = data.brandName;
    if (data.brandLocale !== undefined) updateData.brandLocale = data.brandLocale as any;
    if (data.whatsappPhoneNumberId !== undefined) updateData.whatsappPhoneNumberId = data.whatsappPhoneNumberId;
    if (data.config !== undefined) {
      const current = await this.prisma.tenant.findUniqueOrThrow({
        where: { id: tenantId },
        select: { config: true },
      });
      const existing = (current.config as Record<string, unknown>) ?? {};
      updateData.config = { ...existing, ...data.config } as Prisma.InputJsonValue;
    }
    return this.prisma.tenant.update({ where: { id: tenantId }, data: updateData });
  }
}
