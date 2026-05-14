import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { CustomerPortalService } from "./customer-portal.service";
import { CustomerPortalController } from "./customer-portal.controller";
import { CustomerAuthModule } from "../customer-auth/customer-auth.module";
import { ConversationsModule } from "../modules/conversations/conversations.module";
import { MessagesModule } from "../modules/messages/messages.module";
import { QUEUE_NAMES } from "../queues/queue.module";

@Module({
  imports: [
    CustomerAuthModule,
    ConversationsModule,
    MessagesModule,
    BullModule.registerQueue({ name: QUEUE_NAMES.AI_PROCESS }),
  ],
  providers: [CustomerPortalService],
  controllers: [CustomerPortalController],
})
export class CustomerPortalModule {}
