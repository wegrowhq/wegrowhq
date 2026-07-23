import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import type { AppEnv } from "../../config/env";
import { APP_ENV } from "../../config/config.module";
import { Inject } from "@nestjs/common";

export interface JwtPayload {
  sub: string;
  email: string;
  /** Set when authenticated via org API key. */
  orgId?: string;
  apiKeyId?: string;
  /** Effective scopes when authenticated via API key. */
  permissions?: string[];
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@Inject(APP_ENV) env: AppEnv) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: env.JWT_ACCESS_SECRET,
    });
  }

  validate(payload: JwtPayload): JwtPayload {
    return payload;
  }
}
