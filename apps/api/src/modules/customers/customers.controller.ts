import {
  Controller, Get, Post, Patch, Param, Body, Query, Req, UseGuards, HttpCode, HttpStatus,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { CustomersService } from "./customers.service";
import { Language, OperatorRole, VipLevel } from "@conserige/shared";
import { CustomerStatus } from "@prisma/client";
import { IsEnum, IsOptional, IsString } from "class-validator";

export class CreateCustomerDto {
  @IsString() phoneE164!: string;
  @IsString() @IsOptional() fullName?: string;
  @IsString() @IsOptional() preferredName?: string;
  @IsString() @IsOptional() email?: string;
  @IsEnum(Language) @IsOptional() language?: Language;
  @IsEnum(VipLevel) @IsOptional() vipLevel?: VipLevel;
  @IsString() @IsOptional() city?: string;
  @IsString() @IsOptional() nationality?: string;
}

export class PatchCustomerDto {
  @IsString() @IsOptional() fullName?: string;
  @IsString() @IsOptional() preferredName?: string;
  @IsString() @IsOptional() email?: string;
  @IsEnum(Language) @IsOptional() language?: Language;
  @IsEnum(VipLevel) @IsOptional() vipLevel?: VipLevel;
  @IsEnum(CustomerStatus) @IsOptional() status?: CustomerStatus;
  @IsString() @IsOptional() city?: string;
  @IsString() @IsOptional() nationality?: string;
}

class AddNoteDto {
  @IsString() body!: string;
}

@Controller("customers")
@UseGuards(JwtAuthGuard, RbacGuard)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  @Roles(
    OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR, OperatorRole.READ_ONLY,
  )
  list(
    @Req() req: any,
    @Query("vipLevel") vipLevel?: VipLevel,
    @Query("q") q?: string,
    @Query("page") page?: string,
  ) {
    return this.customers.list({ tenantId: req.user.tenantId, vipLevel, q, page: page ? Number(page) : undefined });
  }

  @Get(":id")
  @Roles(
    OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR, OperatorRole.READ_ONLY,
  )
  get(@Param("id") id: string, @Req() req: any) {
    return this.customers.get(id, req.user.tenantId);
  }

  @Post()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  create(@Body() dto: CreateCustomerDto, @Req() req: any) {
    return this.customers.create(req.user.tenantId, dto);
  }

  @Patch(":id")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  update(@Param("id") id: string, @Body() dto: PatchCustomerDto, @Req() req: any) {
    return this.customers.update(id, req.user.tenantId, dto);
  }

  @Get(":id/notes")
  @Roles(
    OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR, OperatorRole.READ_ONLY,
  )
  getNotes(@Param("id") id: string, @Req() req: any) {
    return this.customers.getNotes(id, req.user.tenantId);
  }

  @Post(":id/notes")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  addNote(@Param("id") id: string, @Body() dto: AddNoteDto, @Req() req: any) {
    return this.customers.addNote(id, req.user.tenantId, req.user.sub, dto.body);
  }
}
