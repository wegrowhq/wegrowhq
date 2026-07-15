import { Inject, Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { User } from "@wegrowhq/db";
import type {
  TwoFactorEnableResponse,
  TwoFactorSetupResponse,
  UserProfile,
} from "@wegrowhq/types";
import * as OTPAuth from "otpauth";
import * as QRCode from "qrcode";
import { createHash, randomBytes } from "node:crypto";
import { APP_ENV } from "../config/config.module";
import type { AppEnv } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import {
  TWO_FACTOR_CHALLENGE_TTL_SECONDS,
  TWO_FACTOR_ISSUER,
  TWO_FACTOR_RECOVERY_CODE_COUNT,
} from "./auth.constants";
import { AuthErrors } from "./auth.errors";
import { decryptSecret, deriveTwoFactorKey, encryptSecret } from "./two-factor.crypto";

export interface TwoFactorChallengePayload {
  sub: string;
  purpose: "2fa_login";
}

@Injectable()
export class TwoFactorService {
  private readonly encryptionKey: Buffer;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {
    this.encryptionKey = deriveTwoFactorKey(
      this.env.TWO_FACTOR_ENCRYPTION_KEY ?? this.env.JWT_ACCESS_SECRET,
    );
  }

  async beginSetup(userId: string): Promise<TwoFactorSetupResponse> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    if (user.twoFactorEnabled) {
      throw AuthErrors.twoFactorAlreadyEnabled();
    }

    const secret = new OTPAuth.Secret({ size: 20 });
    const totp = this.createTotp(user.email, secret.base32);
    const otpauthUrl = totp.toString();
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 220,
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorSecret: encryptSecret(secret.base32, this.encryptionKey),
        twoFactorEnabled: false,
      },
    });

    return {
      secret: secret.base32,
      otpauthUrl,
      qrCodeDataUrl,
    };
  }

  async enable(
    userId: string,
    code: string,
  ): Promise<TwoFactorEnableResponse & { user: UserProfile }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    if (user.twoFactorEnabled) {
      throw AuthErrors.twoFactorAlreadyEnabled();
    }

    if (!user.twoFactorSecret) {
      throw AuthErrors.twoFactorNotInitialized();
    }

    const secret = decryptSecret(user.twoFactorSecret, this.encryptionKey);
    if (!this.verifyTotp(user.email, secret, code)) {
      throw AuthErrors.invalidTwoFactorCode();
    }

    const recoveryCodes = this.generateRecoveryCodes();
    const recoveryRows = recoveryCodes.map((plain) => ({
      userId,
      codeHash: this.hashRecoveryCode(plain),
    }));

    await this.prisma.$transaction([
      this.prisma.twoFactorRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.twoFactorRecoveryCode.createMany({ data: recoveryRows }),
      this.prisma.user.update({
        where: { id: userId },
        data: { twoFactorEnabled: true },
      }),
    ]);

    const updated = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    return {
      recoveryCodes,
      user: this.toUserProfile(updated),
    };
  }

  async disable(userId: string, code: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      throw AuthErrors.twoFactorNotEnabled();
    }

    const accepted = await this.verifyUserCode(user, code);
    if (!accepted) {
      throw AuthErrors.invalidTwoFactorCode();
    }

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          twoFactorEnabled: false,
          twoFactorSecret: null,
        },
      }),
      this.prisma.twoFactorRecoveryCode.deleteMany({ where: { userId } }),
    ]);

    const updated = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    return this.toUserProfile(updated);
  }

  async regenerateRecoveryCodes(
    userId: string,
    code: string,
  ): Promise<{ recoveryCodes: string[] }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      throw AuthErrors.twoFactorNotEnabled();
    }

    const secret = decryptSecret(user.twoFactorSecret, this.encryptionKey);
    if (!this.verifyTotp(user.email, secret, code)) {
      throw AuthErrors.invalidTwoFactorCode();
    }

    const recoveryCodes = this.generateRecoveryCodes();
    await this.prisma.$transaction([
      this.prisma.twoFactorRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.twoFactorRecoveryCode.createMany({
        data: recoveryCodes.map((plain) => ({
          userId,
          codeHash: this.hashRecoveryCode(plain),
        })),
      }),
    ]);

    return { recoveryCodes };
  }

  createLoginChallengeToken(userId: string): Promise<string> {
    const payload: TwoFactorChallengePayload = {
      sub: userId,
      purpose: "2fa_login",
    };

    return this.jwtService.signAsync(payload, {
      expiresIn: TWO_FACTOR_CHALLENGE_TTL_SECONDS,
    });
  }

  async verifyLoginChallenge(
    twoFactorToken: string,
    code: string,
  ): Promise<User> {
    let payload: TwoFactorChallengePayload;

    try {
      payload = await this.jwtService.verifyAsync<TwoFactorChallengePayload>(
        twoFactorToken,
      );
    } catch {
      throw AuthErrors.invalidTwoFactorChallenge();
    }

    if (payload.purpose !== "2fa_login" || !payload.sub) {
      throw AuthErrors.invalidTwoFactorChallenge();
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user?.twoFactorEnabled || !user.twoFactorSecret) {
      throw AuthErrors.twoFactorNotEnabled();
    }

    const accepted = await this.verifyUserCode(user, code);
    if (!accepted) {
      throw AuthErrors.invalidTwoFactorCode();
    }

    return user;
  }

  private async verifyUserCode(user: User, code: string): Promise<boolean> {
    const normalized = code.replace(/\s+/g, "").trim();

    if (!user.twoFactorSecret) {
      return false;
    }

    const secret = decryptSecret(user.twoFactorSecret, this.encryptionKey);
    if (this.verifyTotp(user.email, secret, normalized)) {
      return true;
    }

    const recoveryHash = this.hashRecoveryCode(normalized);
    const match = await this.prisma.twoFactorRecoveryCode.findFirst({
      where: {
        userId: user.id,
        codeHash: recoveryHash,
        usedAt: null,
      },
    });

    if (!match) {
      return false;
    }

    await this.prisma.twoFactorRecoveryCode.update({
      where: { id: match.id },
      data: { usedAt: new Date() },
    });

    return true;
  }

  private verifyTotp(email: string, secret: string, code: string): boolean {
    const totp = this.createTotp(email, secret);
    const delta = totp.validate({ token: code.replace(/\s+/g, ""), window: 1 });
    return delta !== null;
  }

  private createTotp(email: string, secret: string): OTPAuth.TOTP {
    return new OTPAuth.TOTP({
      issuer: TWO_FACTOR_ISSUER,
      label: email,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secret),
    });
  }

  private generateRecoveryCodes(): string[] {
    const codes: string[] = [];
    for (let i = 0; i < TWO_FACTOR_RECOVERY_CODE_COUNT; i += 1) {
      const raw = randomBytes(4).toString("hex").toUpperCase();
      codes.push(`${raw.slice(0, 4)}-${raw.slice(4)}`);
    }
    return codes;
  }

  private hashRecoveryCode(code: string): string {
    const normalized = code.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    return createHash("sha256").update(normalized).digest("hex");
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
      notificationPreferences: user.notificationPreferences as UserProfile["notificationPreferences"],
      createdAt: user.createdAt.toISOString(),
    };
  }
}
