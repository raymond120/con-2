import {
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Logger,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { ConfigService } from "@nestjs/config";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { QUEUE_NAMES } from "../queues/queue.module";
import { WHATSAPP_ADAPTER, type WhatsAppAdapter } from "../whatsapp/whatsapp.adapter";

@Controller("/webhooks/whatsapp")
export class WhatsAppWebhookController {
  private readonly log = new Logger(WhatsAppWebhookController.name);

  constructor(
    @Inject(WHATSAPP_ADAPTER) private readonly adapter: WhatsAppAdapter,
    @InjectQueue(QUEUE_NAMES.WHATSAPP_INBOUND) private readonly inboundQueue: Queue,
    private readonly config: ConfigService,
  ) {}

  /**
   * Meta verification handshake (Cloud API).
   * GET /webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
   */
  @Get()
  verify(
    @Query("hub.mode") mode: string,
    @Query("hub.verify_token") token: string,
    @Query("hub.challenge") challenge: string,
    @Res() res: Response,
  ) {
    const expected = this.config.getOrThrow<string>("WHATSAPP_VERIFY_TOKEN");
    if (mode === "subscribe" && token === expected) {
      res.status(200).send(challenge);
      return;
    }
    res.status(403).send("forbidden");
  }

  /**
   * Inbound webhook. Per Cloud API SLA we MUST acknowledge with 200 in <5s.
   * We push the raw payload onto a queue and let workers do the heavy work.
   */
  @Post()
  @HttpCode(200)
  async receive(
    @Req() req: Request,
    @Headers() headers: Record<string, string | string[]>,
  ) {
    const raw = req.body as Buffer;
    if (!this.adapter.verifyWebhookSignature(raw, headers)) {
      throw new UnauthorizedException("Invalid signature");
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.toString("utf8"));
    } catch {
      this.log.warn("Webhook body was not valid JSON");
      return { ok: true };
    }
    await this.inboundQueue.add("incoming", { payload: parsed });
    return { ok: true };
  }
}
