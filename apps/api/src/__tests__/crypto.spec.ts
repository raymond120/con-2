import { encrypt, decrypt, sha256, randomToken } from "../common/crypto";

describe("common/crypto", () => {
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = "a".repeat(64); // 32 bytes hex
  });

  describe("encrypt / decrypt", () => {
    it("should round-trip plaintext", () => {
      const plain = "super-secret-2FA-key-base32";
      const enc = encrypt(plain);
      expect(enc).not.toBe(plain);
      expect(decrypt(enc)).toBe(plain);
    });

    it("should produce different ciphertext each call (random IV)", () => {
      const plain = "hello";
      const enc1 = encrypt(plain);
      const enc2 = encrypt(plain);
      expect(enc1).not.toBe(enc2);
      // But both should decrypt to same plaintext
      expect(decrypt(enc1)).toBe(plain);
      expect(decrypt(enc2)).toBe(plain);
    });

    it("should throw on tampered ciphertext", () => {
      const plain = "original";
      const enc = encrypt(plain);
      const tampered = enc.slice(0, -4) + "XXXX";
      expect(() => decrypt(tampered)).toThrow();
    });
  });

  describe("sha256", () => {
    it("should produce consistent 64-char hex", () => {
      const h = sha256("test");
      expect(h).toHaveLength(64);
      expect(h).toBe(sha256("test"));
    });

    it("different inputs produce different hashes", () => {
      expect(sha256("a")).not.toBe(sha256("b"));
    });
  });

  describe("randomToken", () => {
    it("should return a 64-char hex string", () => {
      const t = randomToken();
      expect(t).toHaveLength(64);
      expect(t).toMatch(/^[0-9a-f]+$/);
    });

    it("should be unique each call", () => {
      expect(randomToken()).not.toBe(randomToken());
    });
  });
});
