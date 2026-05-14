import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import type { MessageKind } from "@prisma/client";

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  async recordInbound(args: {
    conversationId: string;
    providerMessageId: string;
    kind: string;
    text: string | null;
    raw: unknown;
  }) {
    const upperKind = (args.kind?.toUpperCase() ?? "TEXT") as MessageKind;
    // Empty string + unique constraint = collisions on every subsequent row.
    // Coerce to null instead so multiple rows with no provider id are allowed.
    const pmid = args.providerMessageId && args.providerMessageId.length > 0
      ? args.providerMessageId
      : null;
    const m = await this.prisma.message.create({
      data: {
        conversationId: args.conversationId,
        direction: "INBOUND",
        sender: "CUSTOMER",
        providerMessageId: pmid,
        kind: upperKind,
        text: args.text,
        providerRaw: args.raw as any,
      },
    });
    await this.prisma.conversation.update({
      where: { id: args.conversationId },
      data: {
        lastInboundAt: new Date(),
        lastMessageAt: new Date(),
        unreadCount: { increment: 1 },
      },
    });
    return m;
  }

  async recordOutbound(args: {
    conversationId: string;
    providerMessageId: string;
    kind: "TEXT" | "TEMPLATE";
    text: string | null;
    sender: "AI" | "OPERATOR" | "SYSTEM";
    operatorId: string | null;
  }) {
    const pmid = args.providerMessageId && args.providerMessageId.length > 0
      ? args.providerMessageId
      : null;
    const m = await this.prisma.message.create({
      data: {
        conversationId: args.conversationId,
        direction: "OUTBOUND",
        sender: args.sender,
        operatorId: args.operatorId,
        providerMessageId: pmid,
        kind: args.kind,
        text: args.text,
      },
    });
    await this.prisma.conversation.update({
      where: { id: args.conversationId },
      data: { lastOutboundAt: new Date(), lastMessageAt: new Date() },
    });
    return m;
  }

  list(conversationId: string) {
    return this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
    });
  }
}
