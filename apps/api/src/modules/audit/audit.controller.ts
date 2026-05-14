import { Controller, Get, Query, Req, UseGuards } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";

@Controller("audit")
@UseGuards(JwtAuthGuard, RbacGuard)
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  list(
    @Req() req: any,
    @Query("subjectType") subjectType?: string,
    @Query("subjectId") subjectId?: string,
    @Query("actor") actorId?: string,
    @Query("action") action?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("page") page?: string,
  ) {
    const tenantId = req.user.tenantId;
    const p = page ? Number(page) : 1;
    const pageSize = 50;
    return this.prisma.auditLog.findMany({
      where: {
        tenantId,
        ...(subjectType ? { subjectType } : {}),
        ...(subjectId ? { subjectId } : {}),
        ...(actorId ? { actorId } : {}),
        ...(action ? { action: action as any } : {}),
        ...(from || to ? {
          createdAt: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
          },
        } : {}),
      },
      include: {
        actor: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (p - 1) * pageSize,
      take: pageSize,
    });
  }
}
