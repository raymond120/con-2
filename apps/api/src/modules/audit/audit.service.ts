import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { sha256 } from "../../common/crypto";
import type { AuditAction, OperatorRole } from "@prisma/client";

export interface AuditRecord {
  tenantId: string;
  actorId?: string;
  actorRole?: OperatorRole;
  action: AuditAction;
  subjectType: string;
  subjectId?: string;
  before?: unknown;
  after?: unknown;
  reason?: string;
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(data: AuditRecord): Promise<void> {
    // Get previous row's hash for chain
    const prev = await this.prisma.auditLog.findFirst({
      where: { tenantId: data.tenantId },
      orderBy: { createdAt: "desc" },
      select: { rowHash: true },
    });

    const prevHash = prev?.rowHash ?? "genesis";

    const canonical = JSON.stringify({
      tenantId: data.tenantId,
      actorId: data.actorId ?? null,
      action: data.action,
      subjectType: data.subjectType,
      subjectId: data.subjectId ?? null,
      after: data.after ?? null,
    });

    const rowHash = sha256(prevHash + canonical);

    await this.prisma.auditLog.create({
      data: {
        tenantId: data.tenantId,
        actorId: data.actorId,
        actorRole: data.actorRole,
        action: data.action,
        subjectType: data.subjectType,
        subjectId: data.subjectId,
        before: data.before as any,
        after: data.after as any,
        reason: data.reason,
        ip: data.ip,
        userAgent: data.userAgent,
        prevHash,
        rowHash,
      },
    });
  }
}
