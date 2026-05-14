import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { PrismaService } from "../prisma/prisma.service";
import { MessagesService } from "../modules/messages/messages.service";
import { QUEUE_NAMES } from "../queues/queue.module";
import { WHATSAPP_ADAPTER, type WhatsAppAdapter } from "./whatsapp.adapter";
import { RealtimeGateway } from "../realtime/realtime.gateway";

export interface WhatsAppOutboundJob {
  conversationId: string;
  text?: string;
  template?: { name: string; language: string; components?: unknown[] };
  sender: "AI" | "OPERATOR" | "SYSTEM";
  operatorId?: string | null;
  takeoverTokenAtEnqueue?: number;
  isEscalationHandoff?: boolean;
}

@Processor(QUEUE_NAMES.WHATSAPP_OUTBOUND, { concurrency: 4 })
export class WhatsAppOutboundProcessor extends WorkerHost {
  private readonly log = new Logger(WhatsAppOutboundProcessor.name);

  constructor(
    @Inject(WHATSAPP_ADAPTER) private readonly adapter: WhatsAppAdapter,
    private readonly prisma: PrismaService,
    private readonly messages: MessagesService,
    private readonly realtime: RealtimeGateway,
  ) {
    super();
  }

  async process(job: Job<WhatsAppOutboundJob>): Promise<void> {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: job.data.conversationId },
      include: { customer: true },
    });
    if (!conv) return;

    // Takeover guard: if human took over since this job was enqueued and the
    // sender is the AI, drop it.
    if (
      job.data.sender === "AI" &&
      conv.status === "HUMAN_TAKEOVER" &&
      job.data.takeoverTokenAtEnqueue !== undefined &&
      conv.takeoverToken !== job.data.takeoverTokenAtEnqueue
    ) {
      this.log.log(
        `Skipping AI outbound on conv ${conv.id} (takeover token changed ${job.data.takeoverTokenAtEnqueue}→${conv.takeoverToken})`,
      );
      return;
    }

    const content =
      job.data.template
        ? ({ kind: "template", template: job.data.template } as const)
        : ({ kind: "text", text: job.data.text ?? "" } as const);

    // Reply to the same provider-side address the inbound came from. WAHA
    // delivers messages from new WhatsApp accounts via `<lid>@lid`; sending
    // back to `<lid>@c.us` (the naive translation of the synthesised phone)
    // silently fails. We grab the most recent inbound message's `providerRaw`
    // and read its `from` field — this is the address WAHA wants for replies.
    const lastInbound = await this.prisma.message.findFirst({
      where: { conversationId: conv.id, direction: "INBOUND" },
      orderBy: { createdAt: "desc" },
      select: { providerRaw: true },
    });
    const replyTo =
      ((lastInbound?.providerRaw as Record<string, unknown> | null)?.from as
        | string
        | undefined) ?? conv.customer.phoneE164;

    let result;
    try {
      result = await this.adapter.send(replyTo, content);
    } catch (err) {
      this.log.error(
        `Outbound send failed for conv=${conv.id} to=${replyTo}: ${(err as Error).message}`,
      );
      throw err;
    }
    const persisted = await this.messages.recordOutbound({
      conversationId: conv.id,
      providerMessageId: result.providerMessageId,
      kind: job.data.template ? "TEMPLATE" : "TEXT",
      text: job.data.text ?? null,
      sender: job.data.sender,
      operatorId: job.data.operatorId ?? null,
    });
    this.realtime.emitMessageCreated(conv.id, persisted);
  }
}
