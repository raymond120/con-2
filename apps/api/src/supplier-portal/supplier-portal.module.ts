import { Module } from "@nestjs/common";
import { SupplierPortalService } from "./supplier-portal.service";
import { SupplierPortalController } from "./supplier-portal.controller";
import { SupplierAuthModule } from "../supplier-auth/supplier-auth.module";
import { TicketsModule } from "../modules/tickets/tickets.module";
import { NotificationsModule } from "../modules/notifications/notifications.module";

@Module({
  imports: [SupplierAuthModule, TicketsModule, NotificationsModule],
  providers: [SupplierPortalService],
  controllers: [SupplierPortalController],
})
export class SupplierPortalModule {}
