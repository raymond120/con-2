import { Test } from "@nestjs/testing";
import { JwtService } from "@nestjs/jwt";
import { AuthService } from "../auth/auth.service";
import { TwoFaService } from "../auth/two-fa.service";
import { PasswordResetService } from "../auth/password-reset.service";
import { PrismaService } from "../prisma/prisma.service";
import { REDIS_CLIENT } from "../common/redis.provider";
import * as bcrypt from "bcryptjs";

const mockPrisma = {
  operator: {
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  operatorSession: {
    create: jest.fn(),
    findMany: jest.fn(),
    updateMany: jest.fn(),
  },
  passwordReset: {
    findUnique: jest.fn(),
    updateMany: jest.fn(),
    create: jest.fn(),
  },
  operatorInvite: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
};

const mockJwt = {
  signAsync: jest.fn().mockResolvedValue("mock.jwt.token"),
  verifyAsync: jest.fn(),
};

const mockRedis = {
  ttl: jest.fn().mockResolvedValue(-1),
  incr: jest.fn().mockResolvedValue(1),
  expire: jest.fn().mockResolvedValue(1),
  set: jest.fn().mockResolvedValue("OK"),
  del: jest.fn().mockResolvedValue(1),
};

describe("AuthService", () => {
  let service: AuthService;

  beforeAll(() => {
    process.env.ENCRYPTION_KEY = "0".repeat(64);
  });

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        TwoFaService,
        PasswordResetService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
        { provide: REDIS_CLIENT, useValue: mockRedis },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  describe("login", () => {
    it("should throw UnauthorizedException for unknown email", async () => {
      mockPrisma.operator.findFirst.mockResolvedValue(null);
      await expect(service.login("unknown@x.com", "password")).rejects.toThrow(
        "Invalid credentials",
      );
    });

    it("should throw UnauthorizedException for inactive operator", async () => {
      mockPrisma.operator.findFirst.mockResolvedValue({
        id: "op1",
        status: "SUSPENDED",
        passwordHash: await bcrypt.hash("password", 10),
      });
      await expect(service.login("x@x.com", "password")).rejects.toThrow("Invalid credentials");
    });

    it("should return requires2fa when 2FA is enabled", async () => {
      const hash = await bcrypt.hash("password123", 10);
      mockPrisma.operator.findFirst.mockResolvedValueOnce({
        id: "op1",
        status: "ACTIVE",
        passwordHash: hash,
        twoFaEnabled: true,
        twoFaSecret: "encrypted_secret",
      });
      const result = await service.login("x@x.com", "password123");
      expect(result).toHaveProperty("requires2fa", true);
      expect(result).toHaveProperty("challengeToken");
    });

    it("should return tokens on successful login", async () => {
      const hash = await bcrypt.hash("password123", 10);
      mockPrisma.operator.findFirst.mockResolvedValue({
        id: "op1",
        tenantId: "tenant1",
        email: "x@x.com",
        role: "ADMIN",
        status: "ACTIVE",
        passwordHash: hash,
        twoFaEnabled: false,
      });
      // Reset mocks without clearing return values for this specific test
      mockPrisma.operatorSession.create.mockResolvedValueOnce({ id: "sess1" });
      mockPrisma.operator.update.mockResolvedValueOnce({});
      mockJwt.signAsync.mockResolvedValue("mock.jwt.token");

      const result = await service.login("x@x.com", "password123");
      expect(result).toHaveProperty("accessToken");
      expect(result).toHaveProperty("refreshToken");
      expect(result).toHaveProperty("operatorId", "op1");
    });
  });

  describe("hashPassword", () => {
    it("should return a valid bcrypt hash", async () => {
      const hash = await service.hashPassword("mypassword");
      expect(hash).toMatch(/^\$2[ab]\$/);
      expect(await bcrypt.compare("mypassword", hash)).toBe(true);
    });
  });
});
