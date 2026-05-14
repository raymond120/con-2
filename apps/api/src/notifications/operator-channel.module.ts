import { Module } from "@nestjs/common";
import { WhatsAppModule } from "../whatsapp/whatsapp.module";
import { OperatorChannelService } from "./operator-channel.service";

@Module({
  imports: [WhatsAppModule],
  providers: [OperatorChannelService],
  exports: [OperatorChannelService],
})
export class OperatorChannelModule {}
