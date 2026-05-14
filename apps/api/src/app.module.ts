import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ScheduleModule } from "@nestjs/schedule";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";

import { configValidationSchema, loadConfig } from "./config/config";
import { PrismaModule } from "./prisma/prisma.module";
import { QueueModule } from "./queues/queue.module";
import { RedisModule } from "./common/redis.provider";
import { AuthModule } from "./auth/auth.module";
import { CustomersModule } from "./modules/customers/customers.module";
import { ConversationsModule } from "./modules/conversations/conversations.module";
import { MessagesModule } from "./modules/messages/messages.module";
import { TicketsModule } from "./modules/tickets/tickets.module";
import { SuppliersModule } from "./modules/suppliers/suppliers.module";
import { OperatorsModule } from "./modules/operators/operators.module";
import { ServiceTypesModule } from "./modules/service-types/service-types.module";
import { AnalyticsModule } from "./modules/analytics/analytics.module";
import { AuditModule } from "./modules/audit/audit.module";
import { WebhooksModule } from "./webhooks/webhooks.module";
import { WhatsAppModule } from "./whatsapp/whatsapp.module";
import { AiModule } from "./ai/ai.module";
import { RealtimeModule } from "./realtime/realtime.module";
import { HealthModule } from "./health/health.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { TransactionsModule } from "./modules/transactions/transactions.module";
import { TemplatesModule } from "./modules/templates/templates.module";
import { SearchModule } from "./modules/search/search.module";
import { SettingsModule } from "./modules/settings/settings.module";
import { OperatorChannelModule } from "./notifications/operator-channel.module";
import { CommonModule } from "./common/common.module";
import { SupplierAuthModule } from "./supplier-auth/supplier-auth.module";
import { SupplierPortalModule } from "./supplier-portal/supplier-portal.module";
import { CustomerAuthModule } from "./customer-auth/customer-auth.module";
import { CustomerPortalModule } from "./customer-portal/customer-portal.module";
import { SlaModule } from "./sla/sla.module";
import { PaymentsModule } from "./payments/payments.module";
import { PublicCatalogModule } from "./public-catalog/public-catalog.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadConfig],
      // Look in the api dir, then the repo root, so a single .env at the
      // workspace root works for the whole monorepo.
      envFilePath: [".env", "../../.env"],
      validationSchema: configValidationSchema,
      validationOptions: { allowUnknown: true, abortEarly: false },
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? "info",
        transport:
          process.env.NODE_ENV !== "production"
            ? { target: "pino-pretty", options: { singleLine: true } }
            : undefined,
        redact: {
          paths: [
            "req.headers.authorization",
            "req.headers.cookie",
            'req.headers["x-hub-signature-256"]',
          ],
          remove: false,
          censor: "[REDACTED]",
        },
        customProps: () => ({ service: "api" }),
      },
    }),
    ThrottlerModule.forRoot([
      { name: "global", ttl: 60_000, limit: 300 },
      { name: "auth", ttl: 5 * 60_000, limit: 10 },
    ]),
    ScheduleModule.forRoot(),
    CommonModule,
    PrismaModule,
    RedisModule,
    QueueModule,
    AuthModule,
    AuditModule,
    OperatorsModule,
    CustomersModule,
    ConversationsModule,
    MessagesModule,
    TicketsModule,
    SuppliersModule,
    ServiceTypesModule,
    AnalyticsModule,
    WhatsAppModule,
    AiModule,
    WebhooksModule,
    RealtimeModule,
    HealthModule,
    NotificationsModule,
    TransactionsModule,
    TemplatesModule,
    SearchModule,
    SettingsModule,
    OperatorChannelModule,
    SupplierAuthModule,
    SupplierPortalModule,
    CustomerAuthModule,
    CustomerPortalModule,
    SlaModule,
    PaymentsModule,
    PublicCatalogModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
