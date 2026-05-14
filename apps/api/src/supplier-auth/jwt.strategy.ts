import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import { SUPPLIER_ACCESS_COOKIE } from "./cookie.helpers";

export interface SupplierJwtPayload {
  sub: string; // SupplierUser.id
  tenantId: string;
  supplierId: string;
  email: string;
  kind: "supplier";
}

function fromCookieOrBearer(req: Request): string | null {
  const cookie = req?.cookies?.[SUPPLIER_ACCESS_COOKIE];
  if (cookie) return cookie;
  const header = req?.headers?.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}

/**
 * Distinct Passport strategy for the supplier portal.
 *
 * It is registered under the name `supplier-jwt`, so guards can pick it
 * with `AuthGuard("supplier-jwt")` without colliding with the default
 * operator strategy. Tokens are signed with the same RS256 key pair as
 * operators, but the payload's `kind` discriminator is checked here to
 * reject operator-issued tokens that somehow find their way to a
 * supplier endpoint.
 */
@Injectable()
export class SupplierJwtStrategy extends PassportStrategy(Strategy, "supplier-jwt") {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([fromCookieOrBearer]),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_PUBLIC_KEY").replace(/\\n/g, "\n"),
      algorithms: ["RS256"],
      passReqToCallback: false,
    });
  }

  async validate(payload: SupplierJwtPayload) {
    if (payload.kind !== "supplier") {
      // Defensive: an operator JWT that landed on a supplier endpoint must
      // not authenticate. Throwing here yields a 401.
      throw new Error("Wrong token kind for supplier portal");
    }
    return payload;
  }
}
