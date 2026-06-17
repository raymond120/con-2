import { Body, Controller, NotFoundException, Param, Post, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { QUEUE_NAMES } from "../../queues/queue.module";
import { PrismaService } from "../../prisma/prisma.service";
import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

class SendMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  text!: string;

  @IsOptional()
  @IsString()
  templateName?: string;
}

@Controller("conversations/:id/messages")
@UseGuards(JwtAuthGuard, RbacGuard)
export class MessagesController {
  constructor(
    @InjectQueue(QUEUE_NAMES.WHATSAPP_OUTBOUND) private readonly outbound: Queue,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  async send(
    @Param("id") conversationId: string,
    @Body() dto: SendMessageDto,
    @Req() req: any,
  ) {
    const conv = await this.prisma.conversation.findFirst({
      where: { id: conversationId, tenantId: req.user.tenantId },
    });
    if (!conv) throw new NotFoundException("Conversation not found");
    await this.outbound.add("send", {
      conversationId,
      text: dto.text,
      sender: "OPERATOR",
      operatorId: req.user.sub,
      takeoverTokenAtEnqueue: conv.takeoverToken,
    });
    return { ok: true };
  }
}
