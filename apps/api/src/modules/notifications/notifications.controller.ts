import { Controller, Get, Patch, Post, Param, Query, Req, UseGuards, HttpCode, HttpStatus } from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { NotificationsService } from "./notifications.service";

@Controller("notifications")
@UseGuards(JwtAuthGuard, RbacGuard)
export class NotificationsController {
  constructor(private readonly svc: NotificationsService) {}

  @Get()
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  list(@Req() req: any, @Query("unread") unread?: string) {
    return this.svc.list(req.user.sub, unread === "true");
  }

  @Get("count")
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  count(@Req() req: any) {
    return this.svc.unreadCount(req.user.sub);
  }

  @Patch(":id/read")
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  @HttpCode(HttpStatus.OK)
  markRead(@Param("id") id: string, @Req() req: any) {
    return this.svc.markRead(id, req.user.sub);
  }

  @Post("read-all")
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  @HttpCode(HttpStatus.OK)
  markAllRead(@Req() req: any) {
    return this.svc.markAllRead(req.user.sub);
  }
}
