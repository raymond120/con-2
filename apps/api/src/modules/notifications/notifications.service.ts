import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { OperatorChannelService } from "../../notifications/operator-channel.service";
import type { NotificationKind } from "@prisma/client";

/** Notification kinds that also trigger a WhatsApp push to the operator. */
const HIGH_SEVERITY_KINDS: NotificationKind[] = ["ESCALATION", "TAKEOVER_REQUESTED", "SYSTEM"];

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly operatorChannel: OperatorChannelService,
  ) {}

  list(operatorId: string, onlyUnread = false) {
    return this.prisma.notification.findMany({
      where: {
        operatorId,
        ...(onlyUnread ? { readAt: null } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  async markRead(id: string, operatorId: string) {
    return this.prisma.notification.updateMany({
      where: { id, operatorId },
      data: { readAt: new Date() },
    });
  }

  async markAllRead(operatorId: string) {
    return this.prisma.notification.updateMany({
      where: { operatorId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async dispatch(args: {
    operatorId: string;
    kind: NotificationKind;
    title: string;
    body?: string;
    link?: string;
    payload?: object;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        operatorId: args.operatorId,
        kind: args.kind,
        title: args.title,
        body: args.body,
        link: args.link,
        payload: args.payload ? (args.payload as any) : undefined,
      },
    });

    // Push high-severity notifications to the operator's WhatsApp as well.
    if (HIGH_SEVERITY_KINDS.includes(args.kind)) {
      // Load operator's phone + language preference without blocking the response.
      void this.pushToOperatorWhatsApp(args.operatorId, args.title, args.body);
    }

    return notification;
  }

  private async pushToOperatorWhatsApp(
    operatorId: string,
    title: string,
    body?: string,
  ): Promise<void> {
    try {
      const operator = await this.prisma.operator.findUnique({
        where: { id: operatorId },
        select: { phoneE164: true, language: true },
      });
      if (!operator) return;

      const text = body ? `${title}\n${body}` : title;
      await this.operatorChannel.sendToOperator(operator, { en: text, ar: text });
    } catch {
      // Notification push failure must never surface to callers.
    }
  }

  unreadCount(operatorId: string) {
    return this.prisma.notification.count({
      where: { operatorId, readAt: null },
    });
  }
}
