import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  SetMetadata,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { AuditService } from "../modules/audit/audit.service";
import type { AuditAction, OperatorRole } from "@prisma/client";

export const AUDIT_KEY = "audit_action";
export const AUDIT_SUBJECT_KEY = "audit_subject_type";

export const AuditActionDecorator = (action: AuditAction, subjectType: string) => {
  return (target: any, key?: string, descriptor?: TypedPropertyDescriptor<any>) => {
    SetMetadata(AUDIT_KEY, action)(target, key!, descriptor!);
    SetMetadata(AUDIT_SUBJECT_KEY, subjectType)(target, key!, descriptor!);
    return descriptor;
  };
};

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const action = this.reflector.get<AuditAction>(AUDIT_KEY, ctx.getHandler());
    const subjectType = this.reflector.get<string>(AUDIT_SUBJECT_KEY, ctx.getHandler());

    if (!action || !subjectType) return next.handle();

    const req = ctx.switchToHttp().getRequest();
    const user = req.user as { sub: string; tenantId: string; role: OperatorRole } | undefined;

    return next.handle().pipe(
      tap(async (result) => {
        if (!user) return;
        try {
          await this.audit.record({
            tenantId: user.tenantId,
            actorId: user.sub,
            actorRole: user.role,
            action,
            subjectType,
            subjectId: result?.id ?? req.params?.id,
            after: result ?? undefined,
            reason: req.body?.reason,
            ip: req.ip,
            userAgent: req.headers?.["user-agent"],
          });
        } catch {
          // Audit failure should never break the response
        }
      }),
    );
  }
}
