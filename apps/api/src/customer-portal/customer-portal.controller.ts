import { Body, Controller, Get, Param, Post, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { CustomerJwtGuard } from "../customer-auth/customer-jwt.guard";
import type { CustomerJwtPayload } from "../customer-auth/jwt.strategy";
import { CustomerPortalService } from "./customer-portal.service";

const newRequestSchema = z.object({
  serviceCode: z.string().min(2).max(60),
  text: z.string().min(5).max(4000),
});

@Controller("customer")
@UseGuards(CustomerJwtGuard)
export class CustomerPortalController {
  constructor(private readonly svc: CustomerPortalService) {}

  @Get("tickets")
  list(@Req() req: Request) {
    const u = req.user as CustomerJwtPayload;
    return this.svc.listTickets({ tenantId: u.tenantId, customerId: u.customerId });
  }

  @Get("tickets/:id")
  get(@Req() req: Request, @Param("id") id: string) {
    const u = req.user as CustomerJwtPayload;
    return this.svc.getTicket({
      tenantId: u.tenantId,
      customerId: u.customerId,
      ticketId: id,
    });
  }

  @Get("messages")
  messages(@Req() req: Request) {
    const u = req.user as CustomerJwtPayload;
    return this.svc.listMessages({ tenantId: u.tenantId, customerId: u.customerId });
  }

  @Post("requests")
  submit(@Req() req: Request, @Body() body: unknown) {
    const u = req.user as CustomerJwtPayload;
    const parsed = newRequestSchema.parse(body);
    return this.svc.submitNewRequest({
      tenantId: u.tenantId,
      customerId: u.customerId,
      serviceCode: parsed.serviceCode,
      text: parsed.text,
    });
  }
}
