import { Global, Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { ConfigModule, ConfigService } from "@nestjs/config";

export const QUEUE_NAMES = {
  AI_PROCESS: "ai.process",
  WHATSAPP_INBOUND: "whatsapp.inbound",
  WHATSAPP_OUTBOUND: "whatsapp.outbound",
  TICKETS_SLA: "tickets.sla",
  MEDIA_TRANSCRIBE: "media.transcribe",
  NOTIFICATIONS: "notifications.dispatch",
} as const;

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = new URL(config.getOrThrow<string>("REDIS_URL"));
        return {
          connection: {
            host: url.hostname,
            port: Number(url.port || 6379),
            username: url.username || undefined,
            password: url.password || undefined,
          },
          defaultJobOptions: {
            attempts: 4,
            backoff: { type: "exponential", delay: 2_000 },
            removeOnComplete: { age: 60 * 60 * 24, count: 5_000 },
            removeOnFail: { age: 60 * 60 * 24 * 7 },
          },
        };
      },
    }),
    BullModule.registerQueue(
      ...Object.values(QUEUE_NAMES).map((name) => ({ name })),
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
