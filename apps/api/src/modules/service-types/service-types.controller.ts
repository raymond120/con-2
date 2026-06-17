import { Body, Controller, Get, NotFoundException, Param, Patch, Req, UseGuards } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { AuditService } from "../audit/audit.service";

@Controller("service-types")
@UseGuards(JwtAuthGuard, RbacGuard)
export class ServiceTypesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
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
      where: { tenantId: req.user.tenantId },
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
    const tenantId = req.user.tenantId;
    const before = await this.prisma.serviceType.findFirst({ where: { id, tenantId } });
    if (!before) {
      throw new NotFoundException("Service type not found");
    }
    const updated = await this.prisma.serviceType.update({
      where: { id },
      data: { active: body.active ?? before.active },
    });
    await this.audit.record({
      tenantId,
      actorId: req.user.sub,
      action: "CONFIG_CHANGE",
      subjectType: "service_type",
      subjectId: id,
      before: { active: before.active },
      after: { active: updated.active },
    });
    return updated;
  }
}
