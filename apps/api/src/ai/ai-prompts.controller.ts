import { Controller, Get, Post, Param, Req, UseGuards, HttpCode, HttpStatus } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { PrismaService } from "../prisma/prisma.service";

@Controller("ai/prompts")
@UseGuards(JwtAuthGuard, RbacGuard)
export class AiPromptsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR, OperatorRole.READ_ONLY, OperatorRole.SUPPLIER_COORDINATOR)
  list(@Req() req: any) {
    return this.prisma.aiPromptVersion.findMany({
      where: { tenantId: req.user.tenantId },
      orderBy: [{ code: "asc" }, { version: "desc" }],
    });
  }

  @Post(":id/activate")
  @Roles(OperatorRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async activate(@Param("id") id: string, @Req() req: any) {
    const prompt = await this.prisma.aiPromptVersion.findFirstOrThrow({
      where: { id, tenantId: req.user.tenantId },
    });
    // Deactivate all other versions of the same code
    await this.prisma.aiPromptVersion.updateMany({
      where: { tenantId: req.user.tenantId, code: prompt.code, id: { not: id } },
      data: { active: false },
    });
    return this.prisma.aiPromptVersion.update({
      where: { id },
      data: { active: true, activatedAt: new Date() },
    });
  }
}
