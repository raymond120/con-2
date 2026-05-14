import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { Roles, RbacGuard } from "../../auth/rbac.guard";
import { OperatorRole } from "@conserige/shared";
import { OperatorsService } from "./operators.service";
import { S3Service } from "../../common/s3.service";
import { IsEnum, IsOptional, IsString, MinLength } from "class-validator";

class PatchMeDto {
  @IsString() @IsOptional() fullName?: string;
  @IsString() @IsOptional() language?: string;
  @IsString() @IsOptional() avatarUrl?: string;
  @IsString() @IsOptional() phoneE164?: string;
}

class ChangePasswordDto {
  @IsString() @MinLength(1) currentPassword!: string;
  @IsString() @MinLength(12) newPassword!: string;
}

class PatchOperatorDto {
  @IsEnum(OperatorRole) @IsOptional() role?: OperatorRole;
  @IsString() @IsOptional() status?: string;
}

@Controller()
export class OperatorsController {
  constructor(
    private readonly operators: OperatorsService,
    private readonly s3: S3Service,
  ) {}

  /**
   * Public read for avatars. Streams from S3/MinIO. The avatar URL is stored
   * on the operator profile as `/v1/avatars/<key>` so the browser can render it
   * without exposing object-storage credentials.
   */
  @Get("avatars/:key")
  async serveAvatar(@Param("key") key: string, @Res() res: Response) {
    const obj = await this.s3.getObject(`avatars/${key}`);
    if (!obj) {
      res.status(404).end();
      return;
    }
    if (obj.contentType) res.setHeader("Content-Type", obj.contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    obj.body.pipe(res);
  }

  // ── /operators namespace (everything below requires auth) ─────────────

  @Get("operators")
  @UseGuards(JwtAuthGuard, RbacGuard)
  @Roles(
    OperatorRole.ADMIN,
    OperatorRole.MANAGER,
    OperatorRole.OPERATOR,
    OperatorRole.SUPPLIER_COORDINATOR,
    OperatorRole.READ_ONLY,
  )
  list(@Req() req: any) {
    return this.operators.list(req.user.tenantId);
  }

  @Get("operators/me")
  @UseGuards(JwtAuthGuard)
  me(@Req() req: any) {
    return this.operators.me(req.user.sub);
  }

  @Get("operators/me/sessions")
  @UseGuards(JwtAuthGuard)
  mySessions(@Req() req: any) {
    return this.operators.listMySessions(req.user.sub);
  }

  @Post("operators/me/sessions/:id/revoke")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  revokeSession(@Param("id") id: string, @Req() req: any) {
    return this.operators.revokeMySession(req.user.sub, id);
  }

  @Post("operators/me/sessions/revoke-others")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  revokeOtherSessions(@Req() req: any) {
    return this.operators.revokeMyOtherSessions(req.user.sub);
  }

  @Patch("operators/me")
  @UseGuards(JwtAuthGuard)
  patchMe(@Req() req: any, @Body() dto: PatchMeDto) {
    return this.operators.patchMe(req.user.sub, dto);
  }

  @Post("operators/me/avatar")
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor("file", { limits: { fileSize: 2 * 1024 * 1024 } }),
  )
  async uploadAvatar(
    @Req() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.operators.uploadAvatar({
      operatorId: req.user.sub,
      buffer: file.buffer,
      mimeType: file.mimetype,
      originalName: file.originalname,
    });
  }

  @Post("operators/me/password")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  changePassword(@Req() req: any, @Body() dto: ChangePasswordDto) {
    return this.operators.changeMyPassword(
      req.user.sub,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Patch("operators/:id")
  @UseGuards(JwtAuthGuard, RbacGuard)
  @Roles(OperatorRole.ADMIN)
  patchById(
    @Param("id") id: string,
    @Body() dto: PatchOperatorDto,
    @Req() req: any,
  ) {
    return this.operators.patchById(req.user.tenantId, id, dto);
  }

  @Delete("operators/:id")
  @UseGuards(JwtAuthGuard, RbacGuard)
  @Roles(OperatorRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@Param("id") id: string, @Req() req: any) {
    return this.operators.softDelete(req.user.tenantId, id);
  }
}
