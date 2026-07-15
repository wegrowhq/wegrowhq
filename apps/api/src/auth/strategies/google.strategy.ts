import { Inject, Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy, type Profile, type VerifyCallback } from "passport-google-oauth20";
import { APP_ENV } from "../../config/config.module";
import type { AppEnv } from "../../config/env";
import type { OAuthProfile } from "../oauth.types";

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, "google") {
  constructor(@Inject(APP_ENV) env: AppEnv) {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      throw new Error(
        "GoogleStrategy requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET",
      );
    }

    super({
      clientID: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${env.API_ORIGIN}/auth/google/callback`,
      scope: ["email", "profile"],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const email = profile.emails?.[0]?.value?.trim().toLowerCase();
    const emailVerified = profile.emails?.[0]?.verified !== false;

    if (!email) {
      done(new Error("Google account did not provide an email address"), undefined);
      return;
    }

    const result: OAuthProfile = {
      provider: "google",
      providerUserId: profile.id,
      email,
      displayName:
        profile.displayName?.trim() ||
        profile.name?.givenName?.trim() ||
        email.split("@")[0] ||
        "WeGrowHQ user",
      avatarUrl: profile.photos?.[0]?.value ?? null,
      emailVerified,
    };

    done(null, result);
  }
}
