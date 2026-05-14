import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { TicketsService } from "./tickets.service";
import {
  OperatorRole,
  type TicketStatus,
  type TicketPriority,
} from "@conserige/shared";
import { IsEnum, IsOptional, IsString, MinLength } from "class-validator";
import { Type } from "class-transformer";

class TransitionDto {
  @IsString() to!: string;
  @IsOptional() @IsString() reason?: string;
}

class AssignDto {
  @IsOptional() @IsString() operatorId?: string | null;
}

class PriorityDto {
  @IsString() priority!: TicketPriority;
}

class NoteDto {
  @IsString() @MinLength(1) message!: string;
}

class CreateTicketDto {
  @IsString() customerId!: string;
  @IsString() serviceTypeId!: string;
  @IsString() title!: string;
  @IsString() @IsOptional() conversationId?: string;
  @IsString() @IsOptional() priority?: string;
  @IsString() @IsOptional() summaryEn?: string;
  @IsString() @IsOptional() summaryAr?: string;
}

class PatchTicketDto {
  @IsString() @IsOptional() title?: string;
  @IsString() @IsOptional() summaryEn?: string;
  @IsString() @IsOptional() summaryAr?: string;
  @IsString() @IsOptional() priority?: string;
}

@Controller("tickets")
@UseGuards(JwtAuthGuard, RbacGuard)
export class TicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  list(
    @Req() req: any,
    @Query("status") status?: TicketStatus,
    @Query("assignedOperatorId") assignedOperatorId?: string,
    @Query("service") serviceCode?: string,
    @Query("page") page?: string,
  ) {
    return this.tickets.list({
      tenantId: req.user.tenantId,
      status,
      assignedOperatorId,
      serviceCode,
      page: page ? Number(page) : undefined,
    });
  }

  @Get(":id")
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  get(@Param("id") id: string) {
    return this.tickets.get(id);
  }

  @Patch(":id/transition")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  transition(
    @Param("id") id: string,
    @Body() dto: TransitionDto,
    @Req() req: any,
  ) {
    return this.tickets.transition(id, dto.to as TicketStatus, {
      actorId: req.user.sub,
      reason: dto.reason,
    });
  }

  @Patch(":id/assign")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER)
  assign(@Param("id") id: string, @Body() dto: AssignDto, @Req() req: any) {
    return this.tickets.assign(id, dto.operatorId ?? null, req.user.sub);
  }

  @Patch(":id/priority")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  priority(@Param("id") id: string, @Body() dto: PriorityDto, @Req() req: any) {
    return this.tickets.setPriority(id, dto.priority, req.user.sub);
  }

  @Post(":id/notes")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  note(@Param("id") id: string, @Body() dto: NoteDto, @Req() req: any) {
    return this.tickets.addNote(id, dto.message, req.user.sub);
  }

  @Post()
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  create(@Body() dto: CreateTicketDto, @Req() req: any) {
    return this.tickets.createManual(req.user.tenantId, dto, req.user.sub);
  }

  @Patch(":id")
  @Roles(OperatorRole.ADMIN, OperatorRole.MANAGER, OperatorRole.OPERATOR)
  patch(@Param("id") id: string, @Body() dto: PatchTicketDto, @Req() req: any) {
    return this.tickets.patchTicket(id, req.user.tenantId, dto, req.user.sub);
  }
}
