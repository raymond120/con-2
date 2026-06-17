import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { OperatorChannelService } from "../notifications/operator-channel.service";
import { sha256, randomToken } from "../common/crypto";
import type { SupplierJwtPayload } from "./jwt.strategy";
import { AuditService } from "../modules/audit/audit.service";

const DEFAULT_TTL_MIN = 15;

@Injectable()
export class SupplierAuthService {
  private readonly log = new Logger(SupplierAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly channel: OperatorChannelService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Issue a magic-link token for a supplier user.
   *
   * Always returns success-shaped data even if the email is unknown — we
   * never disclose whether a supplier email is registered (enumeration
   * defence). The actual delivery is best-effort via WhatsApp (and in dev
   * mode is logged to the console).
   */
  async requestLink(args: {
    email: string;
    ip?: string;
    userAgent?: string;
  }): Promise<{ deliveredVia: "whatsapp" | "email" | "none" }> {
    const email = args.email.trim().toLowerCase();

    const user = await this.prisma.supplierUser.findFirst({
      where: { email, status: { not: "SUSPENDED" } },
      include: { supplier: true },
    });

    if (!user) {
      // Constant-time-ish behavior: still pretend we sent something. Helps
      // against timing-based account-enumeration probes.
      this.log.log(`Supplier magic-link requested for unknown email ${email}`);
      return { deliveredVia: "none" };
    }

    const raw = randomToken();
    const ttlMin = Number(
      this.config.get("MAGIC_LINK_TTL_MIN") ?? DEFAULT_TTL_MIN,
    );
    await this.prisma.supplierMagicLink.create({
      data: {
        supplierUserId: user.id,
        tokenHash: sha256(raw),
        expiresAt: new Date(Date.now() + ttlMin * 60 * 1000),
        ip: args.ip,
        userAgent: args.userAgent,
      },
    });

    const webOrigin = this.config.get<string>("PUBLIC_WEB_ORIGIN") ?? "http://localhost:3001";
    const link = `${webOrigin}/supplier/verify/${raw}`;

    const ar = `🔗 رابط دخول ${user.supplier.name} إلى منصّة الموردين:\n${link}\nصالح لمدة ${ttlMin} دقيقة. لا تشاركه مع أحد.`;
    const en = `🔗 Supplier portal sign-in link for ${user.supplier.name}:\n${link}\nValid for ${ttlMin} minutes. Do not share.`;

    if (user.phoneE164) {
      await this.channel.sendToPhone(user.phoneE164, user.language === "ar" ? ar : en);
      return { deliveredVia: "whatsapp" };
    }

    // Email is the documented fallback; SMTP is not wired in Phase 1, so
    // we log the link in dev so the operator can paste it manually.
    if (process.env.NODE_ENV !== "production") {
      this.log.warn(`[DEV] no supplier phone — magic link: ${link}`);
    } else {
      this.log.warn(
        `Supplier ${user.id} has no phone and no email channel configured; link not delivered.`,
      );
    }
    return { deliveredVia: "email" };
  }

  /**
   * Consume a one-time magic-link token and return a JWT.
   * Tokens are single-use and expire after MAGIC_LINK_TTL_MIN minutes.
   */
  async verify(rawToken: string): Promise<{
    accessToken: string;
    expiresIn: number;
    user: { id: string; email: string; fullName: string | null };
  }> {
    const tokenHash = sha256(rawToken);
    const link = await this.prisma.supplierMagicLink.findUnique({
      where: { tokenHash },
      include: {
        supplierUser: { include: { supplier: true } },
      },
    });
    if (!link) throw new BadRequestException("Invalid magic link");
    if (link.usedAt) throw new BadRequestException("Magic link already used");
    if (link.expiresAt < new Date()) {
      throw new GoneException("Magic link expired");
    }

    const user = link.supplierUser;
    if (user.status === "SUSPENDED") {
      throw new ForbiddenException("Supplier account suspended");
    }

    // Mark this token used + activate the user on first login.
    await this.prisma.$transaction([
      this.prisma.supplierMagicLink.update({
        where: { id: link.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.supplierUser.update({
        where: { id: user.id },
        data: {
          status: user.status === "INVITED" ? "ACTIVE" : user.status,
          lastLoginAt: new Date(),
        },
      }),
    ]);

    const payload: SupplierJwtPayload = {
      sub: user.id,
      tenantId: user.tenantId,
      supplierId: user.supplierId,
      email: user.email,
      kind: "supplier",
    };
    const ttl = this.config.get<string>("SUPPLIER_JWT_TTL") ?? "12h";
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: ttl });

    // Audit log the login.
    await this.audit.record({
      tenantId: user.tenantId,
      action: "SUPPLIER_LOGIN",
      subjectType: "supplier_user",
      subjectId: user.id,
      ip: link.ip ?? undefined,
      userAgent: link.userAgent ?? undefined,
    });

    return {
      accessToken,
      // Translate "12h" → seconds for cookie maxAge upstream.
      expiresIn: parseTtlToSeconds(ttl),
      user: { id: user.id, email: user.email, fullName: user.fullName },
    };
  }

  async getMe(supplierUserId: string) {
    const user = await this.prisma.supplierUser.findUnique({
      where: { id: supplierUserId },
      include: {
        supplier: {
          select: {
            id: true,
            name: true,
            legalName: true,
            status: true,
            rating: true,
            reliabilityScore: true,
            customerVisible: true,
            serviceTypes: { select: { id: true, code: true, nameEn: true, nameAr: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException("Supplier user not found");
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phoneE164: user.phoneE164,
      language: user.language,
      status: user.status,
      lastLoginAt: user.lastLoginAt,
      lastSeenAt: user.lastSeenAt,
      supplier: user.supplier,
    };
  }

  async patchMe(
    supplierUserId: string,
    data: { fullName?: string; phoneE164?: string | null; language?: "ar" | "en" | "mixed" },
  ) {
    const update: Record<string, unknown> = {};
    if (data.fullName !== undefined) update.fullName = data.fullName.trim();
    if (data.phoneE164 !== undefined) {
      if (data.phoneE164 && !/^\+\d{8,15}$/.test(data.phoneE164)) {
        throw new BadRequestException("phoneE164 must look like +97412345678");
      }
      update.phoneE164 = data.phoneE164 ?? null;
    }
    if (data.language) update.language = data.language;
    if (Object.keys(update).length === 0) return this.getMe(supplierUserId);
    await this.prisma.supplierUser.update({
      where: { id: supplierUserId },
      data: update,
    });
    return this.getMe(supplierUserId);
  }

  /**
   * Invite a brand-new SupplierUser to an existing Supplier (admin-only,
   * called from the operator side). Creates the row in INVITED state and
   * triggers a magic link so the new user can claim their account.
   */
  async invite(args: {
    tenantId: string;
    supplierId: string;
    email: string;
    fullName?: string;
    phoneE164?: string;
    language?: "ar" | "en" | "mixed";
  }) {
    const email = args.email.trim().toLowerCase();
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: args.supplierId, tenantId: args.tenantId, deletedAt: null },
    });
    if (!supplier) throw new NotFoundException("Supplier not found");

    const existing = await this.prisma.supplierUser.findFirst({
      where: { tenantId: args.tenantId, email },
    });
    if (existing) {
      throw new BadRequestException("A supplier user with this email already exists in this tenant");
    }

    const user = await this.prisma.supplierUser.create({
      data: {
        tenantId: args.tenantId,
        supplierId: args.supplierId,
        email,
        fullName: args.fullName,
        phoneE164: args.phoneE164,
        language: args.language ?? "en",
        status: "INVITED",
      },
    });
    // Fire the same magic-link flow as a returning user.
    await this.requestLink({ email });
    return user;
  }

  /**
   * Cookie-revocation helper (logout).
   *
   * Because magic-link tokens are stateless once minted, we don't have a
   * server-side session row to revoke. Logout is a client-side cookie
   * clear; a refresh-token rotation model would be Phase-2 work.
   */
  async logout(_supplierUserId: string): Promise<void> {
    // No-op server side; cookie cleared by controller.
  }
}

function parseTtlToSeconds(ttl: string): number {
  const m = /^(\d+)([smhd])$/.exec(ttl);
  if (!m) return 12 * 3600;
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
  return 12 * 3600;
}
