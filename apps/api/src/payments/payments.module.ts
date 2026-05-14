import { Module } from "@nestjs/common";
import {
  PaymentsController,
  PaymentsWebhookController,
} from "./payments.controller";
import { PaymentsService } from "./payments.service";
import { PaymentRouter } from "./payment-router";
import { MockPaymentProvider } from "./providers/mock.provider";
import { StripePaymentProvider } from "./providers/stripe.provider";
import { SkipCashPaymentProvider } from "./providers/skipcash.provider";
import { TicketsModule } from "../modules/tickets/tickets.module";
import { NotificationsModule } from "../modules/notifications/notifications.module";

@Module({
  imports: [TicketsModule, NotificationsModule],
  providers: [
    PaymentsService,
    PaymentRouter,
    MockPaymentProvider,
    StripePaymentProvider,
    SkipCashPaymentProvider,
  ],
  controllers: [PaymentsController, PaymentsWebhookController],
  exports: [PaymentsService, PaymentRouter],
})
export class PaymentsModule {}
