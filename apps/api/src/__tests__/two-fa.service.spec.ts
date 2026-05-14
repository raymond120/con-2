import { TwoFaService } from "../auth/two-fa.service";
import * as speakeasy from "speakeasy";

describe("TwoFaService", () => {
  let service: TwoFaService;

  beforeEach(() => {
    // Set required env var for crypto
    process.env.ENCRYPTION_KEY = "0".repeat(64);
    service = new TwoFaService();
  });

  describe("generateSecret", () => {
    it("should generate a base32 secret and otpauth URL", () => {
      const result = service.generateSecret("test@example.com");
      expect(result.secret).toBeTruthy();
      expect(result.otpauthUrl).toContain("otpauth://totp/");
      expect(result.otpauthUrl).toContain("test%40example.com");
    });
  });

  describe("verifyToken", () => {
    it("should verify a valid TOTP token", () => {
      const { secret } = service.generateSecret("test@example.com");
      const token = speakeasy.totp({ secret, encoding: "base32" });
      expect(service.verifyToken(secret, token)).toBe(true);
    });

    it("should reject an invalid token", () => {
      const { secret } = service.generateSecret("test@example.com");
      expect(service.verifyToken(secret, "000000")).toBe(false);
    });
  });

  describe("encrypt/decrypt round trip", () => {
    it("should encrypt and then decrypt back to original", () => {
      const original = "JBSWY3DPEHPK3PXP";
      const encrypted = service.encryptSecret(original);
      expect(encrypted).not.toBe(original);
      const decrypted = service.decryptSecret(encrypted);
      expect(decrypted).toBe(original);
    });
  });

  describe("verifyEncryptedToken", () => {
    it("should verify a token against an encrypted secret", () => {
      const { secret } = service.generateSecret("test@example.com");
      const encrypted = service.encryptSecret(secret);
      const token = speakeasy.totp({ secret, encoding: "base32" });
      expect(service.verifyEncryptedToken(encrypted, token)).toBe(true);
    });

    it("should return false if decryption fails", () => {
      expect(service.verifyEncryptedToken("invalid_base64_garbage!!", "123456")).toBe(false);
    });
  });

  describe("challenge token", () => {
    it("should generate and validate a challenge token", () => {
      const token = service.generateChallengeToken();
      expect(() => service.validateChallengeToken(token)).not.toThrow();
    });

    it("should reject an expired challenge token", () => {
      const payload = Buffer.from(
        JSON.stringify({ ts: Date.now() - 15 * 60 * 1000, nonce: "abc" }),
      ).toString("base64");
      expect(() => service.validateChallengeToken(payload)).toThrow("2FA challenge expired");
    });

    it("should reject a malformed challenge token", () => {
      expect(() => service.validateChallengeToken("not-valid-base64")).toThrow(
        "Invalid 2FA challenge token",
      );
    });
  });
});
