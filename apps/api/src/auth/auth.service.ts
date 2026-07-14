import { Inject, Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { User } from "@wegrowhq/db";
import { Prisma } from "@wegrowhq/db";
import type {
  AuthTokensResponse,
  NotificationPreferences,
  UpdateProfileRequest,
  UserProfile,
} from "@wegrowhq/types";
import * as bcrypt from "bcrypt";
import { APP_ENV } from "../config/config.module";
import type { AppEnv } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { EmailDispatchService } from "../email/email-dispatch.service";
import { PASSWORD_RESET_TTL_MS } from "./auth.constants";
import { AuthErrors } from "./auth.errors";
import {
  createPasswordResetToken,
  createRefreshToken,
  hashToken,
} from "./auth.tokens";
import type { JwtPayload } from "./strategies/jwt.strategy";
import type {
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
  UpdateProfileDto,
} from "./dto/auth.dto";

interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

interface AuthResult extends AuthTokensResponse {
  refreshToken: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailDispatch: EmailDispatchService,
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

    return this.createSessionForUser(user, meta);
  }

  async login(dto: LoginDto, meta: SessionMeta): Promise<AuthResult> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user?.passwordHash) {
      throw AuthErrors.invalidCredentials();
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw AuthErrors.invalidCredentials();
    }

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
      notificationPreferences: user.notificationPreferences as NotificationPreferences,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
