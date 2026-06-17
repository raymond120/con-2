import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { Inject } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { sha256 } from "../common/crypto";
import { WHATSAPP_ADAPTER, type WhatsAppAdapter } from "../whatsapp/whatsapp.adapter";
import type { CustomerJwtPayload } from "./jwt.strategy";
import { AuditService } from "../modules/audit/audit.service";

const DEFAULT_TTL_MIN = 10;
const MAX_OTP_ATTEMPTS = 5;

function genOtp(): string {
  // 6-digit numeric OTP — matches WhatsApp authentication-template UX.
  return String(Math.floor(100000 + Math.random() * 900000));
}

@Injectable()
export class CustomerAuthService {
  private readonly log = new Logger(CustomerAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    @Inject(WHATSAPP_ADAPTER) private readonly whatsapp: WhatsAppAdapter,
  ) {}

  /**
   * Request an OTP for a phone number. Always responds success-shaped
   * (never reveals whether a customer is registered) — but if the
   * customer doesn't exist yet, we create the row + CustomerAuth record
   * lazily so a brand-new customer can register entirely from the web
   * portal.
   */
  async requestOtp(args: {
    tenantId: string;
    phoneE164: string;
    fullName?: string;
    language?: "ar" | "en" | "mixed";
    ip?: string;
    userAgent?: string;
  }): Promise<{ deliveredVia: "whatsapp" | "none"; expiresInSec: number }> {
    if (!/^\+\d{8,15}$/.test(args.phoneE164)) {
      throw new BadRequestException("phoneE164 must look like +97412345678");
    }
    const ttlMin = Number(this.config.get("MAGIC_LINK_TTL_MIN") ?? DEFAULT_TTL_MIN);

    // Lazy customer creation. If we receive a phone we've never seen,
    // create the Customer + CustomerAuth so they can complete login.
    let customer = await this.prisma.customer.findFirst({
      where: { tenantId: args.tenantId, phoneE164: args.phoneE164 },
      include: { auth: true },
    });
    if (!customer) {
      customer = await this.prisma.customer.create({
        data: {
          tenantId: args.tenantId,
          phoneE164: args.phoneE164,
          fullName: args.fullName ?? null,
          language: args.language ?? "ar",
          status: "ACTIVE",
          auth: { create: { status: "ACTIVE" } },
        },
        include: { auth: true },
      });
    } else if (!customer.auth) {
      const createdAuth = await this.prisma.customerAuth.create({
        data: { customerId: customer.id, status: "ACTIVE" },
      });
      customer = { ...customer, auth: createdAuth };
    }

    if (customer.auth?.status === "SUSPENDED") {
      // Mirror the supplier flow — never disclose suspension publicly.
      this.log.warn(`OTP requested for suspended customer ${customer.id}`);
      return { deliveredVia: "none", expiresInSec: ttlMin * 60 };
    }

    const otp = genOtp();
    const tokenHash = sha256(`${customer.id}:${otp}`);
    await this.prisma.customerMagicLink.create({
      data: {
        customerAuthId: customer.auth!.id,
        tokenHash,
        channel: "whatsapp",
        expiresAt: new Date(Date.now() + ttlMin * 60 * 1000),
        ip: args.ip,
        userAgent: args.userAgent,
      },
    });

    const isAr = (customer.language ?? args.language ?? "ar") === "ar";
    const msg = isAr
      ? `رمز الدخول إلى Conserige: ${otp}\nصالح لمدة ${ttlMin} دقيقة. لا تشاركه مع أحد.`
      : `Conserige sign-in code: ${otp}\nValid for ${ttlMin} minutes. Do not share.`;

    try {
      await this.whatsapp.send(args.phoneE164, { kind: "text", text: msg });
    } catch (e) {
      this.log.error(
        `Failed to send customer OTP via WhatsApp: ${(e as Error).message}`,
      );
      if (process.env.NODE_ENV !== "production") {
        this.log.warn(`[DEV] Customer OTP for ${args.phoneE164}: ${otp}`);
      }
    }

    return { deliveredVia: "whatsapp", expiresInSec: ttlMin * 60 };
  }

  /**
   * Verify a 6-digit OTP and mint a customer JWT.
   */
  async verifyOtp(args: {
    tenantId: string;
    phoneE164: string;
    code: string;
  }): Promise<{
    accessToken: string;
    expiresIn: number;
    customer: { id: string; fullName: string | null; phoneE164: string; language: string };
  }> {
    if (!/^\d{6}$/.test(args.code)) {
      throw new BadRequestException("OTP must be 6 digits");
    }

    const customer = await this.prisma.customer.findFirst({
      where: { tenantId: args.tenantId, phoneE164: args.phoneE164 },
      include: { auth: true },
    });
    if (!customer || !customer.auth) {
      throw new BadRequestException("No active sign-in code for this number");
    }
    if (customer.auth.status === "SUSPENDED") {
      throw new ForbiddenException("Account suspended");
    }

    const tokenHash = sha256(`${customer.id}:${args.code}`);
    const link = await this.prisma.customerMagicLink.findFirst({
      where: {
        customerAuthId: customer.auth.id,
        tokenHash,
        usedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!link) {
      // Bump attempts on the most recent un-used link to enforce lockout.
      await this.prisma.customerMagicLink.updateMany({
        where: { customerAuthId: customer.auth.id, usedAt: null },
        data: { attempts: { increment: 1 } },
      });
      // If we've passed the threshold, mark all current links used.
      const current = await this.prisma.customerMagicLink.findFirst({
        where: { customerAuthId: customer.auth.id, usedAt: null },
        orderBy: { createdAt: "desc" },
      });
      if (current && current.attempts >= MAX_OTP_ATTEMPTS) {
        await this.prisma.customerMagicLink.updateMany({
          where: { customerAuthId: customer.auth.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        throw new HttpException("Too many invalid attempts", HttpStatus.TOO_MANY_REQUESTS);
      }
      throw new BadRequestException("Invalid code");
    }
    if (link.expiresAt < new Date()) {
      throw new HttpException("Code expired", HttpStatus.GONE);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.customerMagicLink.update({
        where: { id: link.id },
        data: { usedAt: new Date() },
      });
      await tx.customerAuth.update({
        where: { id: customer.auth!.id },
        data: { lastLoginAt: new Date() },
      });
      await this.audit.recordWithClient(tx as any, {
        tenantId: customer.tenantId,
        action: "CUSTOMER_LOGIN",
        subjectType: "customer",
        subjectId: customer.id,
      });
    });

    const payload: CustomerJwtPayload = {
      sub: customer.auth.id,
      customerId: customer.id,
      tenantId: customer.tenantId,
      phoneE164: customer.phoneE164,
      kind: "customer",
    };
    const ttl = this.config.get<string>("CUSTOMER_JWT_TTL") ?? "30d";
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: ttl });
    return {
      accessToken,
      expiresIn: parseTtlToSeconds(ttl),
      customer: {
        id: customer.id,
        fullName: customer.fullName,
        phoneE164: customer.phoneE164,
        language: customer.language,
      },
    };
  }

  async getMe(customerId: string) {
    const c = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: {
        id: true,
        fullName: true,
        preferredName: true,
        email: true,
        phoneE164: true,
        language: true,
        vipLevel: true,
        preferences: true,
        firstSeenAt: true,
        lastOrderAt: true,
        totalTickets: true,
        completedTickets: true,
      },
    });
    if (!c) throw new NotFoundException("Customer not found");
    return c;
  }

  async patchMe(
    customerId: string,
    data: {
      fullName?: string;
      preferredName?: string;
      email?: string | null;
      language?: "ar" | "en" | "mixed";
      preferences?: Record<string, unknown>;
    },
  ) {
    const update: Record<string, unknown> = {};
    if (data.fullName !== undefined) update.fullName = data.fullName.trim();
    if (data.preferredName !== undefined) update.preferredName = data.preferredName.trim();
    if (data.email !== undefined) {
      if (data.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email)) {
        throw new BadRequestException("Invalid email");
      }
      update.email = data.email ?? null;
    }
    if (data.language) update.language = data.language;
    if (data.preferences) update.preferences = data.preferences;
    if (Object.keys(update).length === 0) return this.getMe(customerId);
    await this.prisma.customer.update({ where: { id: customerId }, data: update });
    return this.getMe(customerId);
  }

  async logout(_customerAuthId: string) {
    // Stateless; cookie cleared by controller.
  }
}

function parseTtlToSeconds(ttl: string): number {
  const m = /^(\d+)([smhd])$/.exec(ttl);
  if (!m) return 30 * 86400;
  const n = Number(m[1]);
  switch (m[2]) {
    case "s":
      return n;
    case "m":
      return n * 60;
    case "h":
      return n * 3600;
    case "d":
      return n * 86400;
  }
  return 30 * 86400;
}
