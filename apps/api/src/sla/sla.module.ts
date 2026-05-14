import { Module, OnModuleInit } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { SlaProcessor } from "./sla.processor";
import { NotificationsModule } from "../modules/notifications/notifications.module";
import { QUEUE_NAMES } from "../queues/queue.module";

/**
 * Wires the SLA breach processor and (re-)registers the periodic
 * sweep job on app boot so we don't depend on a CRON outside the API.
 */
@Module({
  imports: [NotificationsModule],
  providers: [SlaProcessor],
})
export class SlaModule implements OnModuleInit {
  constructor(@InjectQueue(QUEUE_NAMES.TICKETS_SLA) private readonly q: Queue) {}

  async onModuleInit() {
    // Idempotently register a repeating sweep every 5 minutes.
    try {
      await this.q.add(
        "sla.sweep",
        {},
        {
          repeat: { every: 5 * 60 * 1000 },
          jobId: "sla.sweep.repeat",
          removeOnComplete: true,
        },
      );
    } catch {
      // Repeat job already registered — fine.
    }
  }
}
