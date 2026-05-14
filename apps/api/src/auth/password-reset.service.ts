import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { sha256, randomToken } from "../common/crypto";

@Injectable()
export class PasswordResetService {
  constructor(private readonly prisma: PrismaService) {}

  async createToken(operatorId: string): Promise<string> {
    // Expire any previous active tokens
    await this.prisma.passwordReset.updateMany({
      where: { operatorId, usedAt: null },
      data: { usedAt: new Date() },
    });

    const raw = randomToken();
    await this.prisma.passwordReset.create({
      data: {
        operatorId,
        tokenHash: sha256(raw),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      },
    });
    return raw;
  }

  async consumeToken(raw: string): Promise<string | null> {
    const hash = sha256(raw);
    const record = await this.prisma.passwordReset.findUnique({
      where: { tokenHash: hash },
    });
    if (!record) return null;
    if (record.usedAt) return null;
    if (record.expiresAt < new Date()) return null;

    await this.prisma.passwordReset.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    return record.operatorId;
  }
}
