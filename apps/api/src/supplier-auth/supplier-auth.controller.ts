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
import { SupplierAuthService } from "./supplier-auth.service";
import { SupplierJwtGuard } from "./supplier-jwt.guard";
import {
  setSupplierCookie,
  clearSupplierCookie,
} from "./cookie.helpers";
import type { SupplierJwtPayload } from "./jwt.strategy";

const requestLinkSchema = z.object({
  email: z.string().email().max(254),
});

const verifySchema = z.object({
  token: z.string().min(8).max(256),
});

const patchMeSchema = z.object({
  fullName: z.string().max(120).optional(),
  phoneE164: z
    .string()
    .regex(/^\+\d{8,15}$/)
    .nullable()
    .optional(),
  language: z.enum(["ar", "en", "mixed"]).optional(),
});

@Controller("supplier/auth")
export class SupplierAuthController {
  constructor(private readonly auth: SupplierAuthService) {}

  @Post("request-link")
  async requestLink(@Body() body: unknown, @Req() req: Request) {
    const parsed = requestLinkSchema.parse(body);
    return this.auth.requestLink({
      email: parsed.email,
      ip: req.ip,
      userAgent: req.headers["user-agent"]?.toString().slice(0, 200),
    });
  }

  @Post("verify")
  async verify(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const parsed = verifySchema.parse(body);
    const result = await this.auth.verify(parsed.token);
    setSupplierCookie(res, result.accessToken, result.expiresIn);
    return { user: result.user };
  }

  @Post("logout")
  @UseGuards(SupplierJwtGuard)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = req.user as SupplierJwtPayload;
    await this.auth.logout(user.sub);
    clearSupplierCookie(res);
    return { ok: true };
  }
}

@Controller("supplier/me")
@UseGuards(SupplierJwtGuard)
export class SupplierMeController {
  constructor(private readonly auth: SupplierAuthService) {}

  @Get()
  async me(@Req() req: Request) {
    const user = req.user as SupplierJwtPayload;
    return this.auth.getMe(user.sub);
  }

  @Patch()
  async patch(@Req() req: Request, @Body() body: unknown) {
    const user = req.user as SupplierJwtPayload;
    const parsed = patchMeSchema.parse(body);
    return this.auth.patchMe(user.sub, parsed);
  }
}
