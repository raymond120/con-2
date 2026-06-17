import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { ConversationsService } from "./conversations.service";
import { OperatorRole, type ConversationStatus } from "@conserige/shared";

@Controller("conversations")
@UseGuards(JwtAuthGuard, RbacGuard)
export class ConversationsController {
  constructor(
    private readonly conversations: ConversationsService,
  ) {}

  @Get()
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.READ_ONLY,
  )
  list(@Req() req: any, @Query("status") status?: ConversationStatus, @Query("page") page?: string) {
    return this.conversations.list({
      tenantId: req.user.tenantId,
      status,
      page: page ? Number(page) : undefined,
    });
  }

  @Get(":id")
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.READ_ONLY,
  )
  get(@Param("id") id: string, @Req() req: any) {
    return this.conversations.get(id, req.user.tenantId);
  }

  @Post(":id/takeover")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  takeover(
    @Param("id") id: string,
    @Req() req: any,
    @Body() body: { reason?: string },
  ) {
    return this.conversations.takeover(id, req.user.tenantId, req.user.sub, body?.reason);
  }

  @Post(":id/release")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  release(
    @Param("id") id: string,
    @Req() req: any,
    @Body() body: { reason?: string },
  ) {
    return this.conversations.release(id, req.user.tenantId, req.user.sub, body?.reason);
  }

  @Post(":id/resolve")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  resolve(@Param("id") id: string, @Req() req: any) {
    return this.conversations.resolve(id, req.user.tenantId, req.user.sub);
  }
}
