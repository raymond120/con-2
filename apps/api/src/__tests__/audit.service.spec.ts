import { AuditService } from "../modules/audit/audit.service";
import { sha256 } from "../common/crypto";
import { AuditAction } from "@prisma/client";

const mockPrisma = {
  auditLog: {
    findFirst: jest.fn(),
    create: jest.fn(),
  },
};

describe("AuditService — hash chain", () => {
  let service: AuditService;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = "0".repeat(64);
    service = new AuditService(mockPrisma as any);
    jest.clearAllMocks();
  });

  it("should use genesis hash when no previous record exists", async () => {
    mockPrisma.auditLog.findFirst.mockResolvedValue(null);
    mockPrisma.auditLog.create.mockResolvedValue({ id: "log1" });

    await service.record({
      tenantId: "t1",
      actorId: "op1",
      actorRole: "ADMIN",
      action: AuditAction.TRANSACTION_CREATE,
      subjectType: "Ticket",
      subjectId: "ticket1",
      after: { title: "test" },
    });

    const createCall = mockPrisma.auditLog.create.mock.calls[0][0].data;
    expect(createCall.prevHash).toBe("genesis");
    expect(createCall.rowHash).toBeTruthy();
    expect(createCall.rowHash).toHaveLength(64); // sha256 hex
  });

  it("should chain hashes correctly", async () => {
    const prevRowHash = "a".repeat(64);
    mockPrisma.auditLog.findFirst.mockResolvedValue({ rowHash: prevRowHash });
    mockPrisma.auditLog.create.mockResolvedValue({ id: "log2" });

    await service.record({
      tenantId: "t1",
      actorId: "op1",
      actorRole: "ADMIN",
      action: AuditAction.TICKET_TRANSITION,
      subjectType: "Ticket",
      subjectId: "ticket1",
      after: { status: "DONE" },
    });

    const createCall = mockPrisma.auditLog.create.mock.calls[0][0].data;
    expect(createCall.prevHash).toBe(prevRowHash);

    // Verify rowHash is deterministic
    const canonical = JSON.stringify({
      tenantId: "t1",
      actorId: "op1",
      action: AuditAction.TICKET_TRANSITION,
      subjectType: "Ticket",
      subjectId: "ticket1",
      after: { status: "DONE" },
    });
    const expectedHash = sha256(prevRowHash + canonical);
    expect(createCall.rowHash).toBe(expectedHash);
  });

  it("should not throw if previous row lookup fails gracefully (no prev)", async () => {
    mockPrisma.auditLog.findFirst.mockResolvedValue(null);
    mockPrisma.auditLog.create.mockResolvedValue({ id: "log3" });

    await expect(
      service.record({
        tenantId: "t1",
        action: AuditAction.CUSTOMER_DELETE,
        subjectType: "Customer",
      }),
    ).resolves.toBeUndefined();
  });

  it("sha256 is stable across calls", () => {
    const h1 = sha256("hello world");
    const h2 = sha256("hello world");
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });
});
