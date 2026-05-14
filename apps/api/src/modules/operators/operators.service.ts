import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { Language } from "@conserige/shared";
import { S3Service } from "../../common/s3.service";
import * as bcrypt from "bcryptjs";
import * as crypto from "crypto";

const PROFILE_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  status: true,
  avatarUrl: true,
  twoFaEnabled: true,
  language: true,
  phoneE164: true,
  lastLoginAt: true,
  lastSeenAt: true,
} as const;

@Injectable()
export class OperatorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
  ) {}

  list(tenantId: string) {
    return this.prisma.operator.findMany({
      where: { tenantId, deletedAt: null },
      orderBy: { fullName: "asc" },
      select: PROFILE_SELECT,
    });
  }

  me(operatorId: string) {
    return this.prisma.operator.findUniqueOrThrow({
      where: { id: operatorId },
      select: PROFILE_SELECT,
    });
  }

  async patchMe(
    operatorId: string,
    data: {
      fullName?: string;
      language?: string;
      avatarUrl?: string | null;
      phoneE164?: string | null;
    },
  ) {
    if (data.fullName !== undefined) {
      const trimmed = data.fullName.trim();
      if (trimmed.length < 2 || trimmed.length > 80) {
        throw new BadRequestException("fullName must be 2–80 characters");
      }
      data.fullName = trimmed;
    }
    if (data.phoneE164 !== undefined && data.phoneE164 !== null) {
      const phone = data.phoneE164.trim();
      if (phone && !/^\+\d{6,15}$/.test(phone)) {
        throw new BadRequestException("phoneE164 must be in +<country><number> format");
      }
      data.phoneE164 = phone || null;
    }
    return this.prisma.operator.update({
      where: { id: operatorId },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.language !== undefined ? { language: data.language as Language } : {}),
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
        ...(data.phoneE164 !== undefined ? { phoneE164: data.phoneE164 } : {}),
      },
      select: PROFILE_SELECT,
    });
  }

  async listMySessions(operatorId: string) {
    return this.prisma.operatorSession.findMany({
      where: { operatorId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        userAgent: true,
        ip: true,
        createdAt: true,
        expiresAt: true,
      },
    });
  }

  async revokeMySession(operatorId: string, sessionId: string) {
    const result = await this.prisma.operatorSession.updateMany({
      where: { id: sessionId, operatorId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) throw new NotFoundException("Session not found");
    return { ok: true };
  }

  async revokeMyOtherSessions(operatorId: string, exceptSessionId?: string) {
    await this.prisma.operatorSession.updateMany({
      where: {
        operatorId,
        revokedAt: null,
        ...(exceptSessionId ? { NOT: { id: exceptSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  async changeMyPassword(
    operatorId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    if (newPassword.length < 12) {
      throw new BadRequestException("New password must be at least 12 characters");
    }
    const op = await this.prisma.operator.findUnique({
      where: { id: operatorId },
      select: { passwordHash: true },
    });
    if (!op) throw new NotFoundException("Operator not found");
    const ok = await bcrypt.compare(currentPassword, op.passwordHash);
    if (!ok) throw new ForbiddenException("Current password is incorrect");

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.operator.update({
      where: { id: operatorId },
      data: { passwordHash },
    });
    // Invalidate all other sessions (sign-out everywhere except current device).
    await this.prisma.operatorSession.updateMany({
      where: { operatorId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  /**
   * Stores avatar in S3 and returns the new operator profile.
   * The frontend renders the avatar via /v1/avatars/<key> served by this API.
   */
  async uploadAvatar(args: {
    operatorId: string;
    buffer: Buffer;
    mimeType: string;
    originalName: string;
  }) {
    const allowed = new Set([
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
      "image/gif",
    ]);
    if (!allowed.has(args.mimeType)) {
      throw new BadRequestException(
        "Avatar must be png, jpeg, webp, or gif",
      );
    }
    if (args.buffer.length > 2 * 1024 * 1024) {
      throw new BadRequestException("Avatar must be smaller than 2 MB");
    }

    const ext =
      args.mimeType === "image/jpeg" || args.mimeType === "image/jpg"
        ? "jpg"
        : args.mimeType.split("/")[1];
    const key = `avatars/${args.operatorId}-${crypto
      .randomBytes(6)
      .toString("hex")}.${ext}`;

    await this.s3.putObject({
      key,
      body: args.buffer,
      contentType: args.mimeType,
    });

    const avatarUrl = `/v1/avatars/${key.replace(/^avatars\//, "")}`;
    return this.prisma.operator.update({
      where: { id: args.operatorId },
      data: { avatarUrl },
      select: PROFILE_SELECT,
    });
  }

  async patchById(tenantId: string, id: string, data: { role?: string; status?: string }) {
    const op = await this.prisma.operator.findFirst({ where: { id, tenantId } });
    if (!op) throw new NotFoundException("Operator not found");
    return this.prisma.operator.update({
      where: { id },
      data: {
        ...(data.role ? { role: data.role as any } : {}),
        ...(data.status ? { status: data.status as any } : {}),
      },
    });
  }

  async softDelete(tenantId: string, id: string) {
    const op = await this.prisma.operator.findFirst({ where: { id, tenantId } });
    if (!op) throw new NotFoundException("Operator not found");
    return this.prisma.operator.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
