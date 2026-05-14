import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CloudWhatsAppAdapter } from "./adapters/cloud.adapter";
import { MockWhatsAppAdapter } from "./adapters/mock.adapter";
import { WahaWhatsAppAdapter } from "./adapters/waha.adapter";
import { WHATSAPP_ADAPTER, type WhatsAppAdapter } from "./whatsapp.adapter";
import { WhatsAppOutboundProcessor } from "./whatsapp-outbound.processor";
import { WhatsAppInboundProcessor } from "./whatsapp-inbound.processor";
import { ConversationsModule } from "../modules/conversations/conversations.module";
import { CustomersModule } from "../modules/customers/customers.module";
import { MessagesModule } from "../modules/messages/messages.module";

@Module({
  imports: [ConversationsModule, CustomersModule, MessagesModule],
  providers: [
    {
      provide: WHATSAPP_ADAPTER,
      inject: [ConfigService],
      useFactory: (config: ConfigService): WhatsAppAdapter => {
        const provider = config.get<string>("WHATSAPP_PROVIDER") ?? "mock";
        switch (provider) {
          case "cloud":
            return new CloudWhatsAppAdapter(config);
          case "waha":
            return new WahaWhatsAppAdapter(config);
          case "mock":
          default:
            return new MockWhatsAppAdapter(config);
        }
      },
    },
    WhatsAppOutboundProcessor,
    WhatsAppInboundProcessor,
  ],
  exports: [WHATSAPP_ADAPTER],
})
export class WhatsAppModule {}
