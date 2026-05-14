import {
  Controller, Get, Post, Patch, Delete, Param, Body, Req, UseGuards, HttpCode, HttpStatus,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { TemplatesService } from "./templates.service";
import { IsString, IsOptional, IsArray, IsBoolean } from "class-validator";

class CreateTemplateDto {
  @IsString() code!: string;
  @IsString() nameEn!: string;
  @IsString() nameAr!: string;
  @IsString() bodyEn!: string;
  @IsString() bodyAr!: string;
  @IsArray() @IsOptional() variables?: string[];
}

class UpdateTemplateDto {
  @IsString() @IsOptional() nameEn?: string;
  @IsString() @IsOptional() nameAr?: string;
  @IsString() @IsOptional() bodyEn?: string;
  @IsString() @IsOptional() bodyAr?: string;
  @IsArray() @IsOptional() variables?: string[];
  @IsBoolean() @IsOptional() active?: boolean;
}

class RenderDto {
  @IsOptional() variables?: Record<string, string>;
  @IsOptional() lang?: "en" | "ar";
}

@Controller("templates")
@UseGuards(JwtAuthGuard, RbacGuard)
export class TemplatesController {
  constructor(private readonly svc: TemplatesService) {}

  @Get()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  list(@Req() req: any) {
    return this.svc.list(req.user.tenantId);
  }

  @Get(":id")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  get(@Param("id") id: string, @Req() req: any) {
    return this.svc.get(req.user.tenantId, id);
  }

  @Post()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  create(@Body() dto: CreateTemplateDto, @Req() req: any) {
    return this.svc.create(req.user.tenantId, dto);
  }

  @Patch(":id")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  update(@Param("id") id: string, @Body() dto: UpdateTemplateDto, @Req() req: any) {
    return this.svc.update(req.user.tenantId, id, dto);
  }

  @Delete(":id")
  @Roles(OperatorRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param("id") id: string, @Req() req: any) {
    return this.svc.delete(req.user.tenantId, id);
  }

  @Post(":id/render")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  render(@Param("id") id: string, @Body() dto: RenderDto, @Req() req: any) {
    return this.svc.renderById(req.user.tenantId, id, dto.variables ?? {}, dto.lang ?? "en");
  }
}
