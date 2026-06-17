import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query, Req, UseGuards, HttpCode, HttpStatus,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { Language, OperatorRole } from "@conserige/shared";
import { SuppliersService } from "./suppliers.service";
import { SupplierAuthService } from "../../supplier-auth/supplier-auth.service";
import { IsOptional, IsString, IsNumber, IsArray, IsEnum } from "class-validator";
import { Type } from "class-transformer";
import { SupplierStatus } from "@prisma/client";

class CreateSupplierDto {
  @IsString() name!: string;
  @IsString() @IsOptional() legalName?: string;
  @IsString() @IsOptional() contactName?: string;
  @IsString() @IsOptional() contactPhoneE164?: string;
  @IsString() @IsOptional() contactEmail?: string;
  @IsString() @IsOptional() whatsappPhoneE164?: string;
  @IsNumber() @IsOptional() @Type(() => Number) defaultCommissionPct?: number;
  @IsString() @IsOptional() notes?: string;
  @IsArray() @IsOptional() serviceTypeIds?: string[];
}

class UpdateSupplierDto {
  @IsString() @IsOptional() name?: string;
  @IsString() @IsOptional() legalName?: string;
  @IsString() @IsOptional() contactName?: string;
  @IsString() @IsOptional() contactPhoneE164?: string;
  @IsString() @IsOptional() contactEmail?: string;
  @IsString() @IsOptional() whatsappPhoneE164?: string;
  @IsEnum(SupplierStatus) @IsOptional() status?: SupplierStatus;
  @IsNumber() @IsOptional() @Type(() => Number) defaultCommissionPct?: number;
  @IsString() @IsOptional() notes?: string;
  @IsArray() @IsOptional() serviceTypeIds?: string[];
}

class ConfirmAssignmentDto {
  @IsNumber() @IsOptional() @Type(() => Number) finalPriceQar?: number;
}

class CancelAssignmentDto {
  @IsString() @IsOptional() notes?: string;
}

class DispatchDto {
  @IsString() ticketId!: string;
  @IsString() supplierId!: string;
  @IsNumber() @IsOptional() @Type(() => Number) quotedPriceQar?: number;
  @IsString() @IsOptional() notes?: string;
}

class InviteSupplierUserDto {
  @IsString() email!: string;
  @IsString() @IsOptional() fullName?: string;
  @IsString() @IsOptional() phoneE164?: string;
  @IsEnum(Language) @IsOptional() language?: "ar" | "en" | "mixed";
}

@Controller("suppliers")
@UseGuards(JwtAuthGuard, RbacGuard)
export class SuppliersController {
  constructor(
    private readonly suppliers: SuppliersService,
    private readonly supplierAuth: SupplierAuthService,
  ) {}

  @Get()
  @Roles(
    OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR, OperatorRole.READ_ONLY,
  )
  list(@Req() req: any, @Query("serviceCode") serviceCode?: string, @Query("q") q?: string) {
    return this.suppliers.list({ tenantId: req.user.tenantId, serviceCode, q });
  }

  @Get(":id")
  @Roles(
    OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR, OperatorRole.READ_ONLY,
  )
  get(@Param("id") id: string, @Req() req: any) {
    return this.suppliers.get(id, req.user.tenantId);
  }

  @Post()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  create(@Body() dto: CreateSupplierDto, @Req() req: any) {
    return this.suppliers.create(req.user.tenantId, dto);
  }

  @Patch(":id")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  update(@Param("id") id: string, @Body() dto: UpdateSupplierDto, @Req() req: any) {
    return this.suppliers.update(req.user.tenantId, id, dto);
  }

  @Delete(":id")
  @Roles(OperatorRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param("id") id: string, @Req() req: any) {
    return this.suppliers.softDelete(req.user.tenantId, id);
  }

  // Operator-side dispatch endpoint — wires up `dispatchToTicket` so the
  // admin "Dispatch" button on the ticket detail page actually has a
  // route to call. Phase-1 audit identified `POST /suppliers/dispatch`
  // as broken (service method existed without controller binding).
  @Post("dispatch")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.SUPPLIER_COORDINATOR)
  dispatch(@Body() dto: DispatchDto, @Req() req: any) {
    return this.suppliers.dispatchToTicket({
      tenantId: req.user.tenantId,
      ticketId: dto.ticketId,
      supplierId: dto.supplierId,
      quotedPriceQar: dto.quotedPriceQar,
      notes: dto.notes,
    });
  }

  // Invite a SupplierUser to an existing Supplier (admin-only). Triggers
  // a magic-link email/WhatsApp delivery.
  @Post(":id/invite-user")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  inviteUser(
    @Param("id") supplierId: string,
    @Body() dto: InviteSupplierUserDto,
    @Req() req: any,
  ) {
    return this.supplierAuth.invite({
      tenantId: req.user.tenantId,
      supplierId,
      email: dto.email,
      fullName: dto.fullName,
      phoneE164: dto.phoneE164,
      language: dto.language,
    });
  }
}

@Controller("supplier-assignments")
@UseGuards(JwtAuthGuard, RbacGuard)
export class SupplierAssignmentsController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Post(":id/confirm")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.SUPPLIER_COORDINATOR)
  @HttpCode(HttpStatus.OK)
  confirm(@Param("id") id: string, @Body() dto: ConfirmAssignmentDto, @Req() req: any) {
    return this.suppliers.confirmAssignment(req.user.tenantId, id, dto.finalPriceQar);
  }

  @Post(":id/cancel")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.SUPPLIER_COORDINATOR)
  @HttpCode(HttpStatus.OK)
  cancel(@Param("id") id: string, @Body() dto: CancelAssignmentDto, @Req() req: any) {
    return this.suppliers.cancelAssignment(req.user.tenantId, id, dto.notes);
  }
}
