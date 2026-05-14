import { Controller, Get, Patch, Body, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { SettingsService } from "./settings.service";
import { IsOptional, IsString } from "class-validator";

class PatchSettingsDto {
  @IsString() @IsOptional() name?: string;
  @IsString() @IsOptional() brandName?: string;
  @IsString() @IsOptional() brandLocale?: string;
  @IsString() @IsOptional() whatsappPhoneNumberId?: string;
  @IsOptional() config?: Record<string, unknown>;
}

@Controller("settings")
@UseGuards(JwtAuthGuard, RbacGuard)
export class SettingsController {
  constructor(private readonly svc: SettingsService) {}

  @Get()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  get(@Req() req: any) {
    return this.svc.get(req.user.tenantId);
  }

  @Patch()
  @Roles(OperatorRole.ADMIN)
  patch(@Body() dto: PatchSettingsDto, @Req() req: any) {
    return this.svc.patch(req.user.tenantId, dto);
  }
}
