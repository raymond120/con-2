import { Controller, Get } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";

/**
 * Read-only catalog for marketing / customer portal (no JWT). Scoped to
 * `TENANT_ID` — returns only active Wave-1 services so anonymous visitors
 * can pick a service before logging in.
 */
@Controller("public")
export class PublicCatalogController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Get("wave1-services")
  wave1Services() {
    const tenantId = this.config.get<string>("TENANT_ID") ?? "qa-doha";
    return this.prisma.serviceType.findMany({
      where: { tenantId, active: true, launchWave: 1 },
      orderBy: [{ nameEn: "asc" }],
      select: {
        id: true,
        code: true,
        nameAr: true,
        nameEn: true,
        active: true,
        launchWave: true,
      },
    });
  }
}
