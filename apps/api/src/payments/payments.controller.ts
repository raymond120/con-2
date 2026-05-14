import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { PaymentsService } from "./payments.service";
import { PaymentNotConfiguredError } from "./payment-provider.interface";

/**
 * Operator-facing endpoints for opening checkout sessions and reading
 * payment provider state. The webhook live in `payments-webhook.controller.ts`
 * because it must be reachable without auth.
 */
@Controller("payments")
@UseGuards(JwtAuthGuard, RbacGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get("status")
  status() {
    return this.payments.status();
  }

  @Post("checkout")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  @HttpCode(HttpStatus.CREATED)
  async checkout(
    @Body() body: { ticketId?: string; returnUrl?: string },
    @Req() req: any,
  ) {
    if (!body.ticketId) throw new BadRequestException("ticketId is required");
    if (!body.returnUrl) throw new BadRequestException("returnUrl is required");
    try {
      return await this.payments.createCheckout({
        ticketId: body.ticketId,
        actorId: req.user?.sub ?? null,
        returnUrl: body.returnUrl,
      });
    } catch (e) {
      if (e instanceof PaymentNotConfiguredError) {
        throw new BadRequestException(e.message);
      }
      throw e;
    }
  }
}

/**
 * Public webhook endpoint. Excluded from JWT guards because the call
 * comes from the payment provider's servers, not an authenticated user.
 * Authentication is via signature verification inside `handleWebhook`.
 */
@Controller("webhooks/payments")
export class PaymentsWebhookController {
  constructor(private readonly payments: PaymentsService) {}

  @Post(":provider")
  @HttpCode(HttpStatus.OK)
  async webhook(
    @Param("provider") provider: string,
    @Req() req: any,
    @Headers("stripe-signature") stripeSig?: string,
    @Headers("x-skipcash-signature") skipcashSig?: string,
  ) {
    const signature = stripeSig ?? skipcashSig;
    // The route is registered with `express.raw`, so req.body is a Buffer
    // for real provider posts. For the mock provider (manually triggered
    // in dev), it may already be a parsed JSON object.
    let payload: unknown = req.body;
    if (Buffer.isBuffer(payload)) {
      try {
        payload = JSON.parse(payload.toString("utf8"));
      } catch {
        throw new BadRequestException("Webhook body is not valid JSON");
      }
    }
    return this.payments.handleWebhook({ providerId: provider, payload, signature });
  }
}
