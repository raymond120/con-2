import { RealtimeGateway } from "../realtime/realtime.gateway";

function socket(overrides: Partial<any> = {}) {
  return {
    handshake: { auth: {}, headers: {}, ...(overrides.handshake ?? {}) },
    data: overrides.data ?? {},
    join: jest.fn(),
  };
}

describe("RealtimeGateway authentication and room authorization", () => {
  const jwt = { verifyAsync: jest.fn() };
  const prisma = {
    conversation: {
      findFirst: jest.fn(),
    },
  };
  let gateway: RealtimeGateway;

  beforeEach(() => {
    gateway = new RealtimeGateway(jwt as any, prisma as any);
    jest.clearAllMocks();
  });

  it("rejects missing JWT", async () => {
    await expect((gateway as any).authenticate(socket())).rejects.toThrow("missing token");
  });

  it("rejects invalid JWT", async () => {
    jwt.verifyAsync.mockRejectedValue(new Error("bad token"));
    await expect(
      (gateway as any).authenticate(socket({ handshake: { auth: { token: "bad" }, headers: {} } })),
    ).rejects.toThrow("bad token");
  });

  it("accepts a valid operator JWT from handshake auth", async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: "op1", tenantId: "t1", role: "ADMIN" });
    await expect(
      (gateway as any).authenticate(socket({ handshake: { auth: { token: "good" }, headers: {} } })),
    ).resolves.toEqual({ kind: "operator", userId: "op1", tenantId: "t1", role: "ADMIN" });
  });

  it("denies wrong-tenant conversation joins", async () => {
    prisma.conversation.findFirst.mockResolvedValue(null);
    const s = socket({ data: { user: { kind: "operator", userId: "op1", tenantId: "t1", role: "ADMIN" } } });
    await expect(gateway.joinConversation(s as any, "conv1")).resolves.toEqual({ ok: false });
    expect(s.join).not.toHaveBeenCalled();
    expect(prisma.conversation.findFirst).toHaveBeenCalledWith({
      where: { id: "conv1", tenantId: "t1" },
      select: { id: true, customerId: true },
    });
  });

  it("allows correct-tenant operator conversation joins", async () => {
    prisma.conversation.findFirst.mockResolvedValue({ id: "conv1", customerId: "cust1" });
    const s = socket({ data: { user: { kind: "operator", userId: "op1", tenantId: "t1", role: "ADMIN" } } });
    await expect(gateway.joinConversation(s as any, "conv1")).resolves.toEqual({ ok: true });
    expect(s.join).toHaveBeenCalledWith("conv:conv1");
  });

  it("denies customers joining another customer's conversation", async () => {
    prisma.conversation.findFirst.mockResolvedValue({ id: "conv1", customerId: "cust2" });
    const s = socket({
      data: { user: { kind: "customer", userId: "auth1", tenantId: "t1", customerId: "cust1", role: "CUSTOMER" } },
    });
    await expect(gateway.joinConversation(s as any, "conv1")).resolves.toEqual({ ok: false });
    expect(s.join).not.toHaveBeenCalled();
  });

  it("does not support arbitrary room joins", () => {
    const s = socket({ data: { user: { kind: "operator", userId: "op1", tenantId: "t1", role: "ADMIN" } } });
    expect(gateway.denyRawRoomJoin(s as any)).toEqual({ ok: false });
    expect(s.join).not.toHaveBeenCalled();
  });
});
