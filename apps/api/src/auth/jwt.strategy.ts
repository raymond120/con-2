import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";
import type { JwtPayload } from "./auth.service";
import { ACCESS_COOKIE } from "./cookie.helpers";

function fromCookieOrBearer(req: Request): string | null {
  const cookie = req?.cookies?.[ACCESS_COOKIE];
  if (cookie) return cookie;
  // Fallback for API tools / non-browser clients
  const header = req?.headers?.authorization;
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([fromCookieOrBearer]),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_PUBLIC_KEY").replace(/\\n/g, "\n"),
      algorithms: ["RS256"],
      passReqToCallback: false,
    });
  }

  async validate(payload: JwtPayload) {
    return payload;
  }
}
