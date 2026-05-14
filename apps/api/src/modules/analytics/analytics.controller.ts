import { Controller, Get, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { AnalyticsService } from "./analytics.service";

@Controller("analytics")
@UseGuards(JwtAuthGuard, RbacGuard)
export class AnalyticsController {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly config: ConfigService,
  ) {}

  @Get("overview")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR, OperatorRole.READ_ONLY)
  overview() {
    return this.analytics.overview(this.config.getOrThrow<string>("TENANT_ID"));
  }

  @Get("tickets-by-status")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR, OperatorRole.READ_ONLY)
  ticketsByStatus() {
    return this.analytics.ticketsByStatus(this.config.getOrThrow<string>("TENANT_ID"));
  }

  @Get("revenue-by-service")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.READ_ONLY)
  revenueByService() {
    return this.analytics.revenueByService(this.config.getOrThrow<string>("TENANT_ID"));
  }
}
