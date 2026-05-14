import {
  Body,
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import {
  IsEmail,
  IsString,
  MinLength,
  IsOptional,
  IsEnum,
  IsNotEmpty,
  IsPhoneNumber,
} from "class-validator";
import { JwtAuthGuard } from "./jwt-auth.guard";
import type { JwtPayload } from "./auth.service";
import { setAuthCookies, clearAuthCookies, REFRESH_COOKIE } from "./cookie.helpers";
import { OperatorRole } from "@conserige/shared";
import { Roles, RbacGuard } from "./rbac.guard";
import { OperatorChannelService } from "../notifications/operator-channel.service";

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

class TwoFaChallengeDto {
  @IsEmail()
  email!: string;

  @IsString()
  challengeToken!: string;

  @IsString()
  @IsNotEmpty()
  code!: string;
}

class ForgotPasswordDto {
  @IsEmail()
  email!: string;
}

class ResetPasswordDto {
  @IsString()
  token!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

class Setup2faEnableDto {
  @IsString()
  secret!: string;

  @IsString()
  code!: string;
}

class Disable2faDto {
  @IsString()
  password!: string;

  @IsString()
  code!: string;
}

class InviteDto {
  @IsEmail()
  email!: string;

  @IsEnum(OperatorRole)
  @IsOptional()
  role?: OperatorRole;

  /** WhatsApp number in E.164 format (e.g. +97412345678). Optional — if absent, link is logged in dev only. */
  @IsPhoneNumber()
  @IsOptional()
  phoneE164?: string;
}

class AcceptInviteDto {
  @IsString()
  token!: string;

  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

@Controller("/auth")
@Throttle({ auth: { limit: 10, ttl: 5 * 60_000 } })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly operatorChannel: OperatorChannelService,
    private readonly config: ConfigService,
  ) {}

  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(
      dto.email,
      dto.password,
      req.headers["user-agent"],
      req.ip,
    );

    if ("requires2fa" in result) {
      return result;
    }

    setAuthCookies(res, result.accessToken, result.refreshToken);
    return { ok: true, operatorId: result.operatorId };
  }

  @Post("2fa/challenge")
  @HttpCode(HttpStatus.OK)
  async twoFaChallenge(
    @Body() dto: TwoFaChallengeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.twoFaChallenge(
      dto.email,
      dto.challengeToken,
      dto.code,
      req.headers["user-agent"],
      req.ip,
    );
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return { ok: true, operatorId: result.operatorId };
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE];
    if (!rawRefresh) throw new Error("No refresh token");
    const result = await this.auth.refresh(rawRefresh, req.headers["user-agent"], req.ip);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return { ok: true };
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logout(@Req() req: Request & { user: JwtPayload }, @Res({ passthrough: true }) res: Response) {
    clearAuthCookies(res);
    await this.auth.logout(req.user.sub);
    return { ok: true };
  }

  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.auth.forgotPassword(dto.email);
    if (result) {
      const { token, operator } = result;
      const webBase = this.config.get<string>("WEB_BASE_URL") ?? "http://localhost:3001";
      const url = `${webBase}/reset-password/${token}`;
      await this.operatorChannel.sendToOperator(operator, {
        en: `Conserige password reset: ${url} (valid for 1 hour)`,
        ar: `إعادة تعيين كلمة سر كونسيرج: ${url} (صالح لمدة ساعة)`,
      });
    }
    // Always return the same message to avoid user enumeration.
    return { ok: true, message: "If that email exists, a reset link has been sent." };
  }

  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.token, dto.password);
    return { ok: true };
  }

  @Post("2fa/setup")
  @UseGuards(JwtAuthGuard)
  async setup2fa(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.setup2fa({ id: req.user.sub, email: req.user.email });
  }

  @Post("2fa/enable")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async enable2fa(
    @Req() req: Request & { user: JwtPayload },
    @Body() dto: Setup2faEnableDto,
  ) {
    await this.auth.enable2fa(req.user.sub, dto.secret, dto.code);
    return { ok: true };
  }

  @Post("2fa/disable")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async disable2fa(
    @Req() req: Request & { user: JwtPayload },
    @Body() dto: Disable2faDto,
  ) {
    await this.auth.disable2fa(req.user.sub, dto.password, dto.code);
    return { ok: true };
  }

  @Post("invite")
  @UseGuards(JwtAuthGuard, RbacGuard)
  @Roles(OperatorRole.ADMIN)
  async invite(
    @Req() req: Request & { user: JwtPayload },
    @Body() dto: InviteDto,
  ) {
    const token = await this.auth.createInvite(
      req.user.tenantId,
      dto.email,
      dto.role ?? OperatorRole.OPERATOR,
      req.user.sub,
      dto.phoneE164,
    );
    const webBase = this.config.get<string>("WEB_BASE_URL") ?? "http://localhost:3001";
    const url = `${webBase}/accept-invite/${token}`;
    await this.operatorChannel.sendToPhone(dto.phoneE164 ?? null, `You've been invited to Conserige. Accept here: ${url}`);
    return { ok: true, message: "Invite sent." };
  }

  @Post("accept-invite")
  @HttpCode(HttpStatus.OK)
  async acceptInvite(@Body() dto: AcceptInviteDto) {
    await this.auth.acceptInvite(dto.token, dto.fullName, dto.password);
    return { ok: true };
  }

  @Get("sessions")
  @UseGuards(JwtAuthGuard)
  async getSessions(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.getSessions(req.user.sub);
  }

  @Delete("sessions/:id")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async revokeSession(
    @Req() req: Request & { user: JwtPayload },
    @Param("id") sessionId: string,
  ) {
    await this.auth.revokeSession(req.user.sub, sessionId);
    return { ok: true };
  }
}
