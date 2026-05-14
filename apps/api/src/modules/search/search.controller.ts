import { Controller, Get, Query, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { SearchService } from "./search.service";

@Controller("search")
@UseGuards(JwtAuthGuard, RbacGuard)
export class SearchController {
  constructor(private readonly svc: SearchService) {}

  @Get()
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  search(@Query("q") q: string, @Req() req: any) {
    const tenantId = req.user.tenantId;
    return this.svc.search(tenantId, q ?? "");
  }
}
