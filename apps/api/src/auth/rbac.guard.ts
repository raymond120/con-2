import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Logger, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { OperatorRole } from "@conserige/shared";
import { PrismaService } from "../prisma/prisma.service";

export const ROLES_KEY = "roles";
export const Roles = (...roles: OperatorRole[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RbacGuard implements CanActivate {
  private readonly log = new Logger(RbacGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<OperatorRole[]>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = ctx.switchToHttp().getRequest();
    const user = req.user as { sub?: string; tenantId?: string; role?: OperatorRole } | undefined;
    if (!user?.role) throw new ForbiddenException("No role on token");
    if (!required.includes(user.role)) {
      void this.recordUnauthorized(req, user, required);
      throw new ForbiddenException(`Role ${user.role} not allowed; required ${required.join("|")}`);
    }
    return true;
  }

  private async recordUnauthorized(
    req: any,
    user: { sub?: string; tenantId?: string; role?: OperatorRole },
    required: OperatorRole[],
  ) {
    if (!user.tenantId) return;
    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: user.tenantId,
          action: "UNAUTHORIZED_ACCESS",
          actorId: user.sub ?? null,
          actorRole: (user.role ?? null) as any,
          subjectType: "ROUTE",
          subjectId: `${req.method ?? ""} ${req.originalUrl ?? req.url ?? ""}`,
          ip: req.ip ?? null,
          userAgent: req.headers?.["user-agent"] ?? null,
          reason: `required: ${required.join("|")}`,
        },
      });
    } catch (e) {
      this.log.warn(`Failed to write UNAUTHORIZED_ACCESS audit row: ${(e as Error).message}`);
    }
  }
}
