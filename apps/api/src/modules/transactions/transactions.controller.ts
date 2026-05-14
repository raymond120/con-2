import {
  Controller, Get, Post, Param, Body, Query, Req, UseGuards, HttpCode, HttpStatus,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { TransactionsService } from "./transactions.service";
import { IsOptional, IsString, IsNumber, IsPositive } from "class-validator";
import { Type } from "class-transformer";

class CreateTransactionDto {
  @IsString() @IsOptional() ticketId?: string;
  @IsString() @IsOptional() customerId?: string;
  @IsString() @IsOptional() supplierId?: string;
  @IsString() kind!: string;
  @IsNumber() @IsPositive() @Type(() => Number) amountQar!: number;
  @IsString() @IsOptional() currency?: string;
  @IsString() @IsOptional() externalRef?: string;
  @IsString() @IsOptional() description?: string;
}

class RefundDto {
  @IsString() @IsOptional() reason?: string;
}

@Controller("transactions")
@UseGuards(JwtAuthGuard, RbacGuard)
export class TransactionsController {
  constructor(private readonly svc: TransactionsService) {}

  @Get()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.READ_ONLY)
  list(
    @Req() req: any,
    @Query("ticketId") ticketId?: string,
    @Query("customerId") customerId?: string,
    @Query("page") page?: string,
  ) {
    return this.svc.list({
      tenantId: req.user.tenantId,
      ticketId,
      customerId,
      page: page ? parseInt(page) : undefined,
    });
  }

  @Get(":id")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.READ_ONLY)
  get(@Param("id") id: string, @Req() req: any) {
    return this.svc.get(req.user.tenantId, id);
  }

  @Post()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  create(@Body() dto: CreateTransactionDto, @Req() req: any) {
    return this.svc.create(req.user.tenantId, dto);
  }

  @Post(":id/refund")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  @HttpCode(HttpStatus.OK)
  refund(@Param("id") id: string, @Body() dto: RefundDto, @Req() req: any) {
    return this.svc.refund(req.user.tenantId, id, dto.reason);
  }
}
