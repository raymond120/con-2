import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { CUSTOMER_ACCESS_COOKIE } from "./cookie.helpers";

export interface CustomerJwtPayload {
  sub: string; // CustomerAuth.id
  customerId: string;
  tenantId: string;
  phoneE164: string;
  kind: "customer";
}

function fromCookieOrBearer(req: Request): string | null {
  const cookie = req?.cookies?.[CUSTOMER_ACCESS_COOKIE];
  if (cookie) return cookie;
  const header = req?.headers?.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}

@Injectable()
export class CustomerJwtStrategy extends PassportStrategy(Strategy, "customer-jwt") {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([fromCookieOrBearer]),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_PUBLIC_KEY").replace(/\\n/g, "\n"),
      algorithms: ["RS256"],
      passReqToCallback: false,
    });
  }

  async validate(payload: CustomerJwtPayload) {
    if (payload.kind !== "customer") {
      throw new Error("Wrong token kind for customer portal");
    }
    return payload;
  }
}
