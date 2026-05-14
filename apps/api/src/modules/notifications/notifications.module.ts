import { Module } from "@nestjs/common";
import { NotificationsService } from "./notifications.service";
import { NotificationsController } from "./notifications.controller";
import { NotificationEmitterService } from "./notification-emitter.service";
import { OperatorChannelModule } from "../../notifications/operator-channel.module";

@Module({
  imports: [OperatorChannelModule],
  providers: [NotificationsService, NotificationEmitterService],
  controllers: [NotificationsController],
  exports: [NotificationsService, NotificationEmitterService],
})
export class NotificationsModule {}
