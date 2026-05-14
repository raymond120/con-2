import { Injectable, BadRequestException } from "@nestjs/common";
import * as speakeasy from "speakeasy";
import * as QRCode from "qrcode";
import { encrypt, decrypt } from "../common/crypto";

@Injectable()
export class TwoFaService {
  generateSecret(email: string): { secret: string; otpauthUrl: string } {
    const result = speakeasy.generateSecret({
      name: `Conciergé (${email})`,
      length: 20,
    });
    return {
      secret: result.base32,
      otpauthUrl: result.otpauth_url!,
    };
  }

  async generateQrDataUrl(otpauthUrl: string): Promise<string> {
    return QRCode.toDataURL(otpauthUrl);
  }

  verifyToken(secret: string, token: string): boolean {
    return speakeasy.totp.verify({
      secret,
      encoding: "base32",
      token,
      window: 1,
    });
  }

  encryptSecret(secret: string): string {
    return encrypt(secret);
  }

  decryptSecret(encrypted: string): string {
    return decrypt(encrypted);
  }

  verifyEncryptedToken(encryptedSecret: string, token: string): boolean {
    try {
      const secret = this.decryptSecret(encryptedSecret);
      return this.verifyToken(secret, token);
    } catch {
      return false;
    }
  }

  generateChallengeToken(): string {
    return Buffer.from(
      JSON.stringify({ ts: Date.now(), nonce: Math.random().toString(36) })
    ).toString("base64");
  }

  validateChallengeToken(token: string, maxAgeMs = 10 * 60 * 1000): void {
    try {
      const { ts } = JSON.parse(Buffer.from(token, "base64").toString());
      if (Date.now() - ts > maxAgeMs) throw new BadRequestException("2FA challenge expired");
    } catch (e) {
      if (e instanceof BadRequestException) throw e;
      throw new BadRequestException("Invalid 2FA challenge token");
    }
  }
}
