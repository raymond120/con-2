import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { SupplierJwtGuard } from "../supplier-auth/supplier-jwt.guard";
import type { SupplierJwtPayload } from "../supplier-auth/jwt.strategy";
import { SupplierPortalService } from "./supplier-portal.service";

const quoteSchema = z.object({
  amountQar: z.number().positive(),
  notes: z.string().max(2000).optional(),
});

const rejectSchema = z.object({
  reason: z.string().max(500).optional(),
});

const statusSchema = z.object({
  to: z.enum(["IN_PROGRESS", "COMPLETED"]),
});

@Controller("supplier")
@UseGuards(SupplierJwtGuard)
export class SupplierPortalController {
  constructor(private readonly svc: SupplierPortalService) {}

  @Get("assignments")
  list(
    @Req() req: Request,
    @Query("status") status?: string,
    @Query("includeArchived") includeArchived?: string,
  ) {
    const u = req.user as SupplierJwtPayload;
    return this.svc.listAssignments({
      tenantId: u.tenantId,
      supplierId: u.supplierId,
      status,
      includeArchived: includeArchived === "true",
    });
  }

  @Get("assignments/:id")
  get(@Req() req: Request, @Param("id") id: string) {
    const u = req.user as SupplierJwtPayload;
    return this.svc.getAssignment({
      tenantId: u.tenantId,
      supplierId: u.supplierId,
      supplierUserId: u.sub,
      assignmentId: id,
    });
  }

  @Post("assignments/:id/accept")
  accept(@Req() req: Request, @Param("id") id: string) {
    const u = req.user as SupplierJwtPayload;
    return this.svc.accept({
      tenantId: u.tenantId,
      supplierId: u.supplierId,
      supplierUserId: u.sub,
      assignmentId: id,
    });
  }

  @Post("assignments/:id/reject")
  reject(@Req() req: Request, @Param("id") id: string, @Body() body: unknown) {
    const u = req.user as SupplierJwtPayload;
    const parsed = rejectSchema.parse(body ?? {});
    return this.svc.reject({
      tenantId: u.tenantId,
      supplierId: u.supplierId,
      supplierUserId: u.sub,
      assignmentId: id,
      reason: parsed.reason,
    });
  }

  @Post("assignments/:id/quote")
  quote(@Req() req: Request, @Param("id") id: string, @Body() body: unknown) {
    const u = req.user as SupplierJwtPayload;
    const parsed = quoteSchema.parse(body);
    return this.svc.quote({
      tenantId: u.tenantId,
      supplierId: u.supplierId,
      supplierUserId: u.sub,
      assignmentId: id,
      amountQar: parsed.amountQar,
      notes: parsed.notes,
    });
  }

  @Patch("assignments/:id/status")
  setStatus(@Req() req: Request, @Param("id") id: string, @Body() body: unknown) {
    const u = req.user as SupplierJwtPayload;
    const parsed = statusSchema.parse(body);
    return this.svc.setStatus({
      tenantId: u.tenantId,
      supplierId: u.supplierId,
      supplierUserId: u.sub,
      assignmentId: id,
      to: parsed.to,
    });
  }

  @Get("payouts")
  payouts(@Req() req: Request) {
    const u = req.user as SupplierJwtPayload;
    return this.svc.listPayouts({
      tenantId: u.tenantId,
      supplierId: u.supplierId,
    });
  }
}
