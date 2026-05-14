import { Processor, WorkerHost, InjectQueue } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job, Queue } from "bullmq";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { CustomersService } from "../modules/customers/customers.service";
import { ConversationsService } from "../modules/conversations/conversations.service";
import { MessagesService } from "../modules/messages/messages.service";
import { QUEUE_NAMES } from "../queues/queue.module";
import { WHATSAPP_ADAPTER, type WhatsAppAdapter } from "./whatsapp.adapter";
import { REDIS_CLIENT } from "../common/redis.provider";
import type { Redis } from "ioredis";
import { RealtimeGateway } from "../realtime/realtime.gateway";

export interface WhatsAppInboundJob {
  payload: unknown;
}

@Processor(QUEUE_NAMES.WHATSAPP_INBOUND, { concurrency: 16 })
export class WhatsAppInboundProcessor extends WorkerHost {
  private readonly log = new Logger(WhatsAppInboundProcessor.name);

  constructor(
    @Inject(WHATSAPP_ADAPTER) private readonly adapter: WhatsAppAdapter,
    private readonly prisma: PrismaService,
    private readonly customers: CustomersService,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly config: ConfigService,
    private readonly realtime: RealtimeGateway,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @InjectQueue(QUEUE_NAMES.AI_PROCESS) private readonly aiQueue: Queue,
  ) {
    super();
  }

  async process(job: Job<WhatsAppInboundJob>): Promise<void> {
    const tenantId = this.config.getOrThrow<string>("TENANT_ID");
    const inbound = this.adapter.parseInbound(job.data.payload);
    for (const m of inbound) {
      // Idempotency: drop duplicates by provider message id.
      const dedupeKey = `wa:msg:${m.providerMessageId}`;
      const set = await this.redis.set(dedupeKey, "1", "EX", 60 * 60 * 24, "NX");
      if (set !== "OK") {
        this.log.debug(`Duplicate inbound ${m.providerMessageId}, skipping`);
        continue;
      }

      const customer = await this.customers.upsertByPhone({
        tenantId,
        phoneE164: m.fromPhoneE164,
        contactName: m.contactName ?? null,
        languageHint: m.text ? this.detectLanguage(m.text) : null,
      });

      const conv = await this.conversations.openOrResume({
        tenantId,
        customerId: customer.id,
      });

      const message = await this.messages.recordInbound({
        conversationId: conv.id,
        providerMessageId: m.providerMessageId,
        kind: m.kind,
        text: m.text,
        raw: m.raw,
      });

      try {
        this.realtime.emitMessageCreated(conv.id, message);
      } catch (err) {
        this.log.warn(`realtime emit failed: ${(err as Error).message}`);
      }

      if (conv.status === "HUMAN_TAKEOVER") {
        try {
          this.realtime.emitHumanRequired(conv.id);
        } catch {}
        continue;
      }

      try {
        await this.aiQueue.add(
          "process",
          {
            conversationId: conv.id,
            messageId: message.id,
            tenantId,
            takeoverTokenAtEnqueue: conv.takeoverToken,
          },
          { jobId: `${conv.id}-${message.id}` },
        );
        this.log.log(
          `Enqueued AI job for conv=${conv.id} msg=${message.id} customer=${customer.phoneE164}`,
        );
      } catch (err) {
        this.log.error(
          `Failed to enqueue AI job: ${(err as Error).message}`,
          (err as Error).stack,
        );
      }

      // Mark read (typing indicator equivalent on Cloud API).
      try {
        await this.adapter.markRead(m.providerMessageId);
      } catch (err) {
        this.log.warn(`markRead failed for ${m.providerMessageId}: ${(err as Error).message}`);
      }
    }
  }

  private detectLanguage(text: string): "ar" | "en" | "mixed" {
    const ar = /[\u0600-\u06FF]/.test(text);
    const en = /[A-Za-z]{3,}/.test(text);
    if (ar && en) return "mixed";
    if (ar) return "ar";
    return "en";
  }
}
