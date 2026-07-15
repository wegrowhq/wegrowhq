import { Inject, Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { User } from "@wegrowhq/db";
import { Prisma } from "@wegrowhq/db";
import type {
  AuthTokensResponse,
  NotificationPreferences,
  TwoFactorChallengeResponse,
  UpdateProfileRequest,
  UserProfile,
} from "@wegrowhq/types";
import * as bcrypt from "bcrypt";
import { APP_ENV } from "../config/config.module";
import type { AppEnv } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { EmailDispatchService } from "../email/email-dispatch.service";
import {
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_RESET_TTL_MS,
} from "./auth.constants";
import { AuthErrors } from "./auth.errors";
import {
  createEmailVerificationToken,
  createPasswordResetToken,
  createRefreshToken,
  hashToken,
} from "./auth.tokens";
import type { JwtPayload } from "./strategies/jwt.strategy";
import type {
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
  ResendVerificationDto,
  SignupDto,
  UpdateProfileDto,
  ChangePasswordDto,
  VerifyEmailDto,
  VerifyTwoFactorLoginDto,
} from "./dto/auth.dto";
import type { OAuthProfile } from "./oauth.types";
import { TwoFactorService } from "./two-factor.service";

interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

interface AuthResult extends AuthTokensResponse {
  refreshToken: string;
  verificationToken?: string;
}

export type LoginOutcome = AuthResult | TwoFactorChallengeResponse;

export function isTwoFactorChallenge(
  result: LoginOutcome,
): result is TwoFactorChallengeResponse {
  return "requiresTwoFactor" in result && result.requiresTwoFactor === true;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailDispatch: EmailDispatchService,
    private readonly twoFactor: TwoFactorService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  async signup(dto: SignupDto, meta: SessionMeta): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });

    if (existing) {
      throw AuthErrors.emailAlreadyExists();
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName: dto.displayName.trim(),
      },
    });

    const verificationToken = await this.issueEmailVerification(user);
    const session = await this.createSessionForUser(user, meta);

    return {
      ...session,
      ...(this.shouldExposeDevEmailTokens()
        ? { verificationToken }
        : {}),
    };
  }

  async login(dto: LoginDto, meta: SessionMeta): Promise<LoginOutcome> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user?.passwordHash) {
      throw AuthErrors.invalidCredentials();
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw AuthErrors.invalidCredentials();
    }

    return this.finishAuthentication(user, meta);
  }

  async completeTwoFactorLogin(
    dto: VerifyTwoFactorLoginDto,
    meta: SessionMeta,
  ): Promise<AuthResult> {
    const user = await this.twoFactor.verifyLoginChallenge(
      dto.twoFactorToken,
      dto.code,
    );
    return this.createSessionForUser(user, meta);
  }

  async refresh(refreshToken: string, meta: SessionMeta): Promise<AuthResult> {
    const tokenHash = hashToken(refreshToken);
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: { user: true },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw AuthErrors.invalidSession();
    }

    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    return this.createSessionForUser(session.user, meta);
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = hashToken(refreshToken);
    await this.prisma.session.updateMany({
      where: { refreshTokenHash: tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    return this.toUserProfile(user);
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto | UpdateProfileRequest,
  ): Promise<UserProfile> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        displayName: dto.displayName?.trim(),
        timezone: dto.timezone,
        avatarUrl: dto.avatarUrl,
        notificationPreferences:
          dto.notificationPreferences !== undefined
            ? (dto.notificationPreferences as Prisma.InputJsonValue)
            : undefined,
      },
    });

    return this.toUserProfile(user);
  }

  /**
   * Change password (requires current) or set password for OAuth-only accounts.
   * Other sessions are revoked; the caller's refresh session is kept when provided.
   */
  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    currentRefreshToken?: string,
  ): Promise<UserProfile> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    if (user.passwordHash) {
      if (!dto.currentPassword) {
        throw AuthErrors.currentPasswordRequired();
      }

      const valid = await bcrypt.compare(
        dto.currentPassword,
        user.passwordHash,
      );
      if (!valid) {
        throw AuthErrors.invalidCurrentPassword();
      }
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    const excludeHash = currentRefreshToken
      ? hashToken(currentRefreshToken)
      : undefined;

    await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(excludeHash ? { refreshTokenHash: { not: excludeHash } } : {}),
      },
      data: { revokedAt: new Date() },
    });

    return this.toUserProfile(updated);
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ resetToken?: string }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user) {
      return {};
    }

    const token = createPasswordResetToken();
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });

    const resetUrl = `${this.env.WEB_ORIGIN}/reset-password?token=${encodeURIComponent(token)}`;
    await this.emailDispatch.sendPasswordReset({
      to: email,
      displayName: user.displayName,
      resetUrl,
    });

    if (
      this.env.NODE_ENV === "development" &&
      this.env.EMAIL_PROVIDER === "console"
    ) {
      return { resetToken: token };
    }

    return {};
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const tokenHash = hashToken(dto.token);
    const resetToken = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !resetToken ||
      resetToken.usedAt ||
      resetToken.expiresAt.getTime() <= Date.now()
    ) {
      throw AuthErrors.invalidResetToken();
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.session.updateMany({
        where: { userId: resetToken.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<UserProfile> {
    const tokenHash = hashToken(dto.token);
    const verification = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !verification ||
      verification.usedAt ||
      verification.expiresAt.getTime() <= Date.now()
    ) {
      throw AuthErrors.invalidVerificationToken();
    }

    if (verification.user.emailVerifiedAt) {
      await this.prisma.emailVerificationToken.update({
        where: { id: verification.id },
        data: { usedAt: new Date() },
      });
      return this.toUserProfile(verification.user);
    }

    const [user] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: verification.userId },
        data: { emailVerifiedAt: new Date() },
      }),
      this.prisma.emailVerificationToken.update({
        where: { id: verification.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.emailVerificationToken.updateMany({
        where: {
          userId: verification.userId,
          usedAt: null,
          id: { not: verification.id },
        },
        data: { usedAt: new Date() },
      }),
    ]);

    return this.toUserProfile(user);
  }

  /**
   * Soft verification — always succeeds for unknown/already-verified emails
   * so callers cannot enumerate accounts.
   */
  async resendVerification(
    dto: ResendVerificationDto,
  ): Promise<{ verificationToken?: string }> {
    if (!dto.email) {
      throw AuthErrors.unauthorized();
    }

    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || user.emailVerifiedAt) {
      return {};
    }

    const verificationToken = await this.issueEmailVerification(user);

    if (this.shouldExposeDevEmailTokens()) {
      return { verificationToken };
    }

    return {};
  }

  async resendVerificationForUser(
    userId: string,
  ): Promise<{ verificationToken?: string }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    if (user.emailVerifiedAt) {
      throw AuthErrors.emailAlreadyVerified();
    }

    const verificationToken = await this.issueEmailVerification(user);

    if (this.shouldExposeDevEmailTokens()) {
      return { verificationToken };
    }

    return {};
  }

  isGoogleOAuthEnabled(): boolean {
    return Boolean(this.env.GOOGLE_CLIENT_ID && this.env.GOOGLE_CLIENT_SECRET);
  }

  /**
   * Sign in or register via OAuth. Links by provider account first, then by email.
   */
  async loginWithOAuth(
    profile: OAuthProfile,
    meta: SessionMeta,
  ): Promise<LoginOutcome> {
    const email = profile.email.trim().toLowerCase();
    if (!email) {
      throw AuthErrors.oauthEmailRequired();
    }

    const existingAccount = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerUserId: {
          provider: profile.provider,
          providerUserId: profile.providerUserId,
        },
      },
      include: { user: true },
    });

    if (existingAccount) {
      const user = await this.maybeMarkOAuthEmailVerified(
        existingAccount.user,
        profile,
      );
      return this.finishAuthentication(user, meta);
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      await this.prisma.oAuthAccount.create({
        data: {
          userId: existingUser.id,
          provider: profile.provider,
          providerUserId: profile.providerUserId,
        },
      });

      const user = await this.maybeMarkOAuthEmailVerified(existingUser, profile);
      const withAvatar =
        !user.avatarUrl && profile.avatarUrl
          ? await this.prisma.user.update({
              where: { id: user.id },
              data: { avatarUrl: profile.avatarUrl },
            })
          : user;

      return this.finishAuthentication(withAvatar, meta);
    }

    const user = await this.prisma.user.create({
      data: {
        email,
        displayName: profile.displayName.trim() || email.split("@")[0]!,
        avatarUrl: profile.avatarUrl ?? null,
        passwordHash: null,
        emailVerifiedAt: profile.emailVerified ? new Date() : null,
        oauthAccounts: {
          create: {
            provider: profile.provider,
            providerUserId: profile.providerUserId,
          },
        },
      },
    });

    return this.finishAuthentication(user, meta);
  }

  private async finishAuthentication(
    user: User,
    meta: SessionMeta,
  ): Promise<LoginOutcome> {
    if (user.twoFactorEnabled) {
      const twoFactorToken =
        await this.twoFactor.createLoginChallengeToken(user.id);
      return {
        requiresTwoFactor: true,
        twoFactorToken,
      };
    }

    return this.createSessionForUser(user, meta);
  }

  private async maybeMarkOAuthEmailVerified(
    user: User,
    profile: OAuthProfile,
  ): Promise<User> {
    if (user.emailVerifiedAt || !profile.emailVerified) {
      return user;
    }

    return this.prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date() },
    });
  }

  private async issueEmailVerification(user: User): Promise<string> {
    const token = createEmailVerificationToken();

    await this.prisma.emailVerificationToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    await this.prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      },
    });

    const verifyUrl = `${this.env.WEB_ORIGIN}/verify-email?token=${encodeURIComponent(token)}`;
    await this.emailDispatch.sendEmailVerification({
      to: user.email,
      displayName: user.displayName,
      verifyUrl,
    });

    return token;
  }

  private shouldExposeDevEmailTokens(): boolean {
    return (
      this.env.NODE_ENV === "development" &&
      this.env.EMAIL_PROVIDER === "console"
    );
  }

  private async createSessionForUser(
    user: User,
    meta: SessionMeta,
  ): Promise<AuthResult> {
    const refreshToken = createRefreshToken();
    const expiresAt = new Date(
      Date.now() + this.env.JWT_REFRESH_TTL_SECONDS * 1000,
    );

    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: hashToken(refreshToken),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
        expiresAt,
      },
    });

    const accessToken = await this.signAccessToken(user);

    return {
      accessToken,
      refreshToken,
      user: this.toUserProfile(user),
    };
  }

  private signAccessToken(user: User): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
    };

    return this.jwtService.signAsync(payload, {
      expiresIn: this.env.JWT_ACCESS_TTL_SECONDS,
    });
  }

  private toUserProfile(user: User): UserProfile {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      timezone: user.timezone,
      emailVerified: user.emailVerifiedAt !== null,
      twoFactorEnabled: user.twoFactorEnabled,
      hasPassword: user.passwordHash !== null,
      notificationPreferences: user.notificationPreferences as NotificationPreferences,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
