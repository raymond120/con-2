import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import type { Redis } from "ioredis";
import { PrismaService } from "../prisma/prisma.service";
import { TwoFaService } from "./two-fa.service";
import { PasswordResetService } from "./password-reset.service";
import { sha256, randomToken } from "../common/crypto";
import { REDIS_CLIENT } from "../common/redis.provider";
import { OperatorRole } from "@conserige/shared";

export interface JwtPayload {
  sub: string;
  tenantId: string;
  role: OperatorRole;
  email: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  // Lockout policy: 5 failed attempts within 15 minutes locks for 15 minutes.
  private readonly LOCKOUT_MAX_ATTEMPTS = 5;
  private readonly LOCKOUT_WINDOW_SEC = 15 * 60;
  private readonly LOCKOUT_DURATION_SEC = 15 * 60;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly twoFa: TwoFaService,
    private readonly passwordReset: PasswordResetService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  private failKey(email: string) {
    return `auth:fail:${email.toLowerCase()}`;
  }

  private lockKey(email: string) {
    return `auth:lock:${email.toLowerCase()}`;
  }

  private async ensureNotLocked(email: string) {
    const ttl = await this.redis.ttl(this.lockKey(email));
    if (ttl > 0) {
      throw new HttpException(
        { message: "Too many failed attempts. Try again later.", code: "ACCOUNT_LOCKED", retryAfterSec: ttl },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async recordFailedAttempt(email: string) {
    const k = this.failKey(email);
    const count = await this.redis.incr(k);
    if (count === 1) await this.redis.expire(k, this.LOCKOUT_WINDOW_SEC);
    if (count >= this.LOCKOUT_MAX_ATTEMPTS) {
      await this.redis.set(this.lockKey(email), "1", "EX", this.LOCKOUT_DURATION_SEC);
      await this.redis.del(k);
    }
  }

  private async clearFailedAttempts(email: string) {
    await Promise.all([this.redis.del(this.failKey(email)), this.redis.del(this.lockKey(email))]);
  }

  private buildPayload(op: {
    id: string;
    tenantId: string;
    role: string;
    email: string;
  }): JwtPayload {
    return {
      sub: op.id,
      tenantId: op.tenantId,
      role: op.role as OperatorRole,
      email: op.email,
    };
  }

  async signTokens(payload: JwtPayload): Promise<AuthTokens> {
    const accessToken = await this.jwt.signAsync(payload);
    const refreshToken = await this.jwt.signAsync(
      { ...payload, kind: "refresh" },
      { expiresIn: "30d" },
    );
    return { accessToken, refreshToken };
  }

  async createSession(
    operatorId: string,
    refreshToken: string,
    userAgent?: string,
    ip?: string,
  ): Promise<string> {
    const session = await this.prisma.operatorSession.create({
      data: {
        operatorId,
        refreshHash: await bcrypt.hash(refreshToken, 10),
        userAgent,
        ip,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    return session.id;
  }

  async login(
    email: string,
    password: string,
    userAgent?: string,
    ip?: string,
  ): Promise<
    | (AuthTokens & { operatorId: string; sessionId: string })
    | { requires2fa: true; challengeToken: string }
  > {
    await this.ensureNotLocked(email);

    const op = await this.prisma.operator.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
    });
    if (!op || op.status !== "ACTIVE") {
      await this.recordFailedAttempt(email);
      throw new UnauthorizedException("Invalid credentials");
    }
    const ok = await bcrypt.compare(password, op.passwordHash);
    if (!ok) {
      await this.recordFailedAttempt(email);
      throw new UnauthorizedException("Invalid credentials");
    }

    if (op.twoFaEnabled) {
      return {
        requires2fa: true,
        challengeToken: this.twoFa.generateChallengeToken(),
      };
    }

    await this.clearFailedAttempts(email);

    const payload = this.buildPayload(op);
    const tokens = await this.signTokens(payload);
    const sessionId = await this.createSession(op.id, tokens.refreshToken, userAgent, ip);

    await this.prisma.operator.update({
      where: { id: op.id },
      data: { lastLoginAt: new Date() },
    });

    return { ...tokens, operatorId: op.id, sessionId };
  }

  async twoFaChallenge(
    email: string,
    challengeToken: string,
    totpCode: string,
    userAgent?: string,
    ip?: string,
  ): Promise<AuthTokens & { operatorId: string; sessionId: string }> {
    await this.ensureNotLocked(email);
    this.twoFa.validateChallengeToken(challengeToken);

    const op = await this.prisma.operator.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null, twoFaEnabled: true },
    });
    if (!op) {
      await this.recordFailedAttempt(email);
      throw new UnauthorizedException("Invalid credentials");
    }
    if (!op.twoFaSecret) throw new UnauthorizedException("2FA not configured");

    const valid = this.twoFa.verifyEncryptedToken(op.twoFaSecret, totpCode);
    if (!valid) {
      await this.recordFailedAttempt(email);
      throw new UnauthorizedException("Invalid 2FA code");
    }

    await this.clearFailedAttempts(email);

    const payload = this.buildPayload(op);
    const tokens = await this.signTokens(payload);
    const sessionId = await this.createSession(op.id, tokens.refreshToken, userAgent, ip);

    await this.prisma.operator.update({
      where: { id: op.id },
      data: { lastLoginAt: new Date() },
    });

    return { ...tokens, operatorId: op.id, sessionId };
  }

  async refresh(
    rawRefreshToken: string,
    userAgent?: string,
    ip?: string,
  ): Promise<AuthTokens & { sessionId: string }> {
    let payload: JwtPayload & { kind?: string };
    try {
      payload = await this.jwt.verifyAsync(rawRefreshToken);
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }
    if (payload.kind !== "refresh") throw new UnauthorizedException("Not a refresh token");

    const sessions = await this.prisma.operatorSession.findMany({
      where: { operatorId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
    });

    const matched = await Promise.all(
      sessions.map(async (s) => ({
        session: s,
        ok: await bcrypt.compare(rawRefreshToken, s.refreshHash),
      })),
    ).then((results) => results.find((r) => r.ok));

    if (!matched) throw new UnauthorizedException("Refresh token not recognised");

    // Revoke used token (rotate)
    await this.prisma.operatorSession.update({
      where: { id: matched.session.id },
      data: { revokedAt: new Date() },
    });

    const op = await this.prisma.operator.findUnique({ where: { id: payload.sub } });
    if (!op || op.status !== "ACTIVE") throw new UnauthorizedException("Account inactive");

    const newPayload = this.buildPayload(op);
    const tokens = await this.signTokens(newPayload);
    const sessionId = await this.createSession(op.id, tokens.refreshToken, userAgent, ip);

    return { ...tokens, sessionId };
  }

  async logout(operatorId: string, sessionId?: string): Promise<void> {
    if (sessionId) {
      await this.prisma.operatorSession.updateMany({
        where: { id: sessionId, operatorId },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.operatorSession.updateMany({
        where: { operatorId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  }

  async forgotPassword(
    email: string,
  ): Promise<{ token: string; operator: { phoneE164?: string | null; language?: string | null } } | null> {
    const op = await this.prisma.operator.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null, status: "ACTIVE" },
      select: { id: true, phoneE164: true, language: true },
    });
    if (!op) return null;
    const token = await this.passwordReset.createToken(op.id);
    return { token, operator: { phoneE164: op.phoneE164, language: op.language } };
  }

  async resetPassword(rawToken: string, newPassword: string): Promise<void> {
    const operatorId = await this.passwordReset.consumeToken(rawToken);
    if (!operatorId) throw new BadRequestException("Invalid or expired reset token");

    const hash = await bcrypt.hash(newPassword, 12);
    await this.prisma.operator.update({
      where: { id: operatorId },
      data: { passwordHash: hash },
    });
    // Revoke all sessions
    await this.prisma.operatorSession.updateMany({
      where: { operatorId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async setup2fa(operator: { id: string; email: string }): Promise<{
    secret: string;
    otpauthUrl: string;
    qrDataUrl: string;
  }> {
    const { secret, otpauthUrl } = this.twoFa.generateSecret(operator.email);
    const qrDataUrl = await this.twoFa.generateQrDataUrl(otpauthUrl);
    return { secret, otpauthUrl, qrDataUrl };
  }

  async enable2fa(
    operatorId: string,
    plainSecret: string,
    totpCode: string,
  ): Promise<void> {
    const valid = this.twoFa.verifyToken(plainSecret, totpCode);
    if (!valid) throw new BadRequestException("Invalid TOTP code");

    const encrypted = this.twoFa.encryptSecret(plainSecret);
    await this.prisma.operator.update({
      where: { id: operatorId },
      data: { twoFaSecret: encrypted, twoFaEnabled: true },
    });
  }

  async disable2fa(
    operatorId: string,
    password: string,
    totpCode: string,
  ): Promise<void> {
    const op = await this.prisma.operator.findUnique({ where: { id: operatorId } });
    if (!op) throw new UnauthorizedException();
    const ok = await bcrypt.compare(password, op.passwordHash);
    if (!ok) throw new ForbiddenException("Wrong password");
    if (!op.twoFaSecret || !this.twoFa.verifyEncryptedToken(op.twoFaSecret, totpCode)) {
      throw new BadRequestException("Invalid TOTP code");
    }
    await this.prisma.operator.update({
      where: { id: operatorId },
      data: { twoFaSecret: null, twoFaEnabled: false },
    });
  }

  async createInvite(
    tenantId: string,
    email: string,
    role: string,
    invitedById: string,
    phoneE164?: string,
  ): Promise<string> {
    const raw = randomToken();
    await this.prisma.operatorInvite.create({
      data: {
        tenantId,
        email: email.toLowerCase(),
        role: role as any,
        phoneE164: phoneE164 ?? null,
        tokenHash: sha256(raw),
        invitedById,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });
    return raw;
  }

  async acceptInvite(rawToken: string, fullName: string, password: string): Promise<void> {
    const hash = sha256(rawToken);
    const invite = await this.prisma.operatorInvite.findUnique({ where: { tokenHash: hash } });
    if (!invite) throw new BadRequestException("Invalid invite token");
    if (invite.acceptedAt) throw new BadRequestException("Invite already used");
    if (invite.expiresAt < new Date()) throw new BadRequestException("Invite expired");

    const passwordHash = await bcrypt.hash(password, 12);
    await this.prisma.operator.create({
      data: {
        tenantId: invite.tenantId,
        email: invite.email,
        passwordHash,
        fullName,
        role: invite.role,
        status: "ACTIVE",
      },
    });
    await this.prisma.operatorInvite.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date() },
    });
  }

  async getSessions(operatorId: string) {
    return this.prisma.operatorSession.findMany({
      where: { operatorId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
  }

  async revokeSession(operatorId: string, sessionId: string): Promise<void> {
    await this.prisma.operatorSession.updateMany({
      where: { id: sessionId, operatorId },
      data: { revokedAt: new Date() },
    });
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }
}
