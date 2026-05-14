import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { z } from "zod";
import { ConfigService } from "@nestjs/config";
import { CustomerAuthService } from "./customer-auth.service";
import { CustomerJwtGuard } from "./customer-jwt.guard";
import {
  setCustomerCookie,
  clearCustomerCookie,
} from "./cookie.helpers";
import type { CustomerJwtPayload } from "./jwt.strategy";

const requestOtpSchema = z.object({
  phoneE164: z.string().regex(/^\+\d{8,15}$/),
  fullName: z.string().max(120).optional(),
  language: z.enum(["ar", "en", "mixed"]).optional(),
});

const verifyOtpSchema = z.object({
  phoneE164: z.string().regex(/^\+\d{8,15}$/),
  code: z.string().regex(/^\d{6}$/),
});

const patchMeSchema = z.object({
  fullName: z.string().max(120).optional(),
  preferredName: z.string().max(60).optional(),
  email: z.string().email().nullable().optional(),
  language: z.enum(["ar", "en", "mixed"]).optional(),
  preferences: z.record(z.unknown()).optional(),
});

@Controller("customer/auth")
export class CustomerAuthController {
  constructor(
    private readonly auth: CustomerAuthService,
    private readonly config: ConfigService,
  ) {}

  @Post("request-otp")
  async request(@Body() body: unknown, @Req() req: Request) {
    const parsed = requestOtpSchema.parse(body);
    return this.auth.requestOtp({
      tenantId: this.config.get<string>("TENANT_ID") ?? "qa-doha",
      phoneE164: parsed.phoneE164,
      fullName: parsed.fullName,
      language: parsed.language,
      ip: req.ip,
      userAgent: req.headers["user-agent"]?.toString().slice(0, 200),
    });
  }

  @Post("verify-otp")
  async verify(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = verifyOtpSchema.parse(body);
    const result = await this.auth.verifyOtp({
      tenantId: this.config.get<string>("TENANT_ID") ?? "qa-doha",
      phoneE164: parsed.phoneE164,
      code: parsed.code,
    });
    setCustomerCookie(res, result.accessToken, result.expiresIn);
    return { customer: result.customer };
  }

  @Post("logout")
  @UseGuards(CustomerJwtGuard)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const u = req.user as CustomerJwtPayload;
    await this.auth.logout(u.sub);
    clearCustomerCookie(res);
    return { ok: true };
  }
}

@Controller("customer/me")
@UseGuards(CustomerJwtGuard)
export class CustomerMeController {
  constructor(private readonly auth: CustomerAuthService) {}

  @Get()
  me(@Req() req: Request) {
    const u = req.user as CustomerJwtPayload;
    return this.auth.getMe(u.customerId);
  }

  @Patch()
  patch(@Req() req: Request, @Body() body: unknown) {
    const u = req.user as CustomerJwtPayload;
    const parsed = patchMeSchema.parse(body);
    return this.auth.patchMe(u.customerId, parsed);
  }
}
