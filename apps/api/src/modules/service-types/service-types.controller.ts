import { Body, Controller, Get, Param, Patch, Req, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../../prisma/prisma.service";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";

@Controller("service-types")
@UseGuards(JwtAuthGuard, RbacGuard)
export class ServiceTypesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  list(@Req() req: any) {
    return this.prisma.serviceType.findMany({
      where: { tenantId: req.user?.tenantId ?? this.config.getOrThrow<string>("TENANT_ID") },
      orderBy: [{ launchWave: "asc" }, { nameEn: "asc" }],
    });
  }

  @Patch(":id")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  async patch(
    @Param("id") id: string,
    @Body() body: { active?: boolean },
    @Req() req: any,
  ) {
    const tenantId = req.user?.tenantId ?? this.config.getOrThrow<string>("TENANT_ID");
    const before = await this.prisma.serviceType.findFirst({ where: { id, tenantId } });
    if (!before) {
      const { NotFoundException } = await import("@nestjs/common");
      throw new NotFoundException("Service type not found");
    }
    const updated = await this.prisma.serviceType.update({
      where: { id },
      data: { active: body.active ?? before.active },
    });
    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId: req.user?.sub ?? null,
        action: "ROLE_CHANGE",
        subjectType: "service_type",
        subjectId: id,
        before: { active: before.active },
        after: { active: updated.active },
      },
    });
    return updated;
  }
}
