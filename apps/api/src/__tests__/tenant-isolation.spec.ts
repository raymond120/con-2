import { BadRequestException, NotFoundException } from "@nestjs/common";
import { TicketsService } from "../modules/tickets/tickets.service";
import { CustomersService } from "../modules/customers/customers.service";
import { ConversationsService } from "../modules/conversations/conversations.service";
import { MessagesController } from "../modules/messages/messages.controller";

describe("tenant isolation service guards", () => {
  const prisma: any = {
    $transaction: jest.fn(async (cb: any) => cb(prisma)),
    ticket: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    customer: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    serviceType: {
      findFirst: jest.fn(),
    },
    conversation: {
      findFirst: jest.fn(),
    },
    ticketEvent: {
      create: jest.fn(),
    },
  };
  const notifier: any = {
    onTicketTransition: jest.fn(),
    onTicketAssigned: jest.fn(),
    onConversationEscalated: jest.fn(),
  };
  const audit: any = { recordWithClient: jest.fn(), record: jest.fn() };
  const outbound: any = { add: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("blocks cross-tenant ticket detail", async () => {
    prisma.ticket.findFirst.mockResolvedValue(null);
    const svc = new TicketsService(prisma, notifier, audit);
    await expect(svc.get("ticket1", "tenant1")).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.ticket.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "ticket1", tenantId: "tenant1" },
    }));
  });

  it("blocks manual ticket creation with a foreign customer", async () => {
    prisma.customer.findFirst.mockResolvedValue(null);
    prisma.serviceType.findFirst.mockResolvedValue({ id: "svc1" });
    const svc = new TicketsService(prisma, notifier, audit);
    await expect(
      svc.createManual(
        "tenant1",
        { customerId: "foreign", serviceTypeId: "svc1", title: "Test" },
        "op1",
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("blocks cross-tenant ticket transition", async () => {
    prisma.ticket.findFirst.mockResolvedValue(null);
    const svc = new TicketsService(prisma, notifier, audit);
    await expect(
      svc.transition("ticket1", "tenant1", "INFO_GATHERING", { actorId: "op1" }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.ticket.findFirst).toHaveBeenCalledWith({ where: { id: "ticket1", tenantId: "tenant1" } });
  });

  it("blocks cross-tenant ticket patch", async () => {
    prisma.ticket.findFirst.mockResolvedValue(null);
    const svc = new TicketsService(prisma, notifier, audit);
    await expect(svc.patchTicket("ticket1", "tenant1", { title: "x" }, "op1")).rejects.toThrow("Ticket not found");
    expect(prisma.ticket.findFirst).toHaveBeenCalledWith({ where: { id: "ticket1", tenantId: "tenant1" } });
  });

  it("blocks manual ticket creation with a foreign service type", async () => {
    prisma.customer.findFirst.mockResolvedValue({ id: "cust1" });
    prisma.serviceType.findFirst.mockResolvedValue(null);
    const svc = new TicketsService(prisma, notifier, audit);
    await expect(
      svc.createManual(
        "tenant1",
        { customerId: "cust1", serviceTypeId: "foreign", title: "Test" },
        "op1",
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("blocks manual ticket creation with a foreign or mismatched conversation", async () => {
    prisma.customer.findFirst.mockResolvedValue({ id: "cust1" });
    prisma.serviceType.findFirst.mockResolvedValue({ id: "svc1" });
    prisma.conversation.findFirst.mockResolvedValue(null);
    const svc = new TicketsService(prisma, notifier, audit);
    await expect(
      svc.createManual(
        "tenant1",
        { customerId: "cust1", serviceTypeId: "svc1", conversationId: "foreign", title: "Test" },
        "op1",
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.conversation.findFirst).toHaveBeenCalledWith({
      where: { id: "foreign", tenantId: "tenant1", customerId: "cust1" },
      select: { id: true },
    });
  });

  it("scopes customer detail by tenant", async () => {
    prisma.customer.findFirst.mockResolvedValue(null);
    const svc = new CustomersService(prisma);
    await expect(svc.get("cust1", "tenant1")).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.customer.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "cust1", tenantId: "tenant1", deletedAt: null },
    }));
  });

  it("blocks cross-tenant customer updates", async () => {
    const svc = new CustomersService(prisma);
    await svc.update("cust1", "tenant1", { fullName: "Nope" });
    expect(prisma.customer.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "cust1", tenantId: "tenant1" },
    }));
  });

  it("scopes conversation detail by tenant", async () => {
    prisma.conversation.findFirst.mockResolvedValue(null);
    const svc = new ConversationsService(prisma, notifier, audit);
    await expect(svc.get("conv1", "tenant1")).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.conversation.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "conv1", tenantId: "tenant1" },
    }));
  });

  it("blocks operator message sending to a foreign conversation", async () => {
    prisma.conversation.findFirst.mockResolvedValue(null);
    const controller = new MessagesController(outbound, prisma);
    await expect(
      controller.send("conv1", { text: "hello" } as any, { user: { tenantId: "tenant1", sub: "op1" } }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(outbound.add).not.toHaveBeenCalled();
    expect(prisma.conversation.findFirst).toHaveBeenCalledWith({
      where: { id: "conv1", tenantId: "tenant1" },
    });
  });
});
