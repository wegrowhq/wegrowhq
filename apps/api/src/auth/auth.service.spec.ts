import { AuthErrorCode } from "@wegrowhq/types";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import type { AppEnv } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { AuthErrors, getAuthErrorBody } from "./auth.errors";
import { AuthService } from "./auth.service";
import { hashToken } from "./auth.tokens";
import { EmailDispatchService } from "../email/email-dispatch.service";
import { TwoFactorService } from "./two-factor.service";

jest.mock("bcrypt");

describe("AuthService", () => {
  let service: AuthService;
  let prisma: jest.Mocked<
    Pick<
      PrismaService,
      | "user"
      | "session"
      | "passwordResetToken"
      | "emailVerificationToken"
      | "oAuthAccount"
      | "$transaction"
    >
  >;
  let jwtService: jest.Mocked<Pick<JwtService, "signAsync">>;
  let emailDispatch: jest.Mocked<
    Pick<EmailDispatchService, "sendPasswordReset" | "sendEmailVerification">
  >;
  let twoFactor: jest.Mocked<
    Pick<
      TwoFactorService,
      "createLoginChallengeToken" | "verifyLoginChallenge"
    >
  >;
  const env: AppEnv = {
    NODE_ENV: "test",
    PORT: 4000,
    WEB_ORIGIN: "http://localhost:3000",
    API_ORIGIN: "http://localhost:4000",
    DATABASE_URL: "postgresql://test",
    JWT_ACCESS_SECRET: "test-secret-at-least-32-characters-long",
    JWT_ACCESS_TTL_SECONDS: 900,
    JWT_REFRESH_TTL_SECONDS: 604800,
    REFRESH_COOKIE_NAME: "wegrowhq_refresh",
    COOKIE_SECURE: false,
    GOOGLE_CLIENT_ID: "google-client-id",
    GOOGLE_CLIENT_SECRET: "google-client-secret",
    CACHE_PROVIDER: "memory",
    QUEUE_PROVIDER: "memory",
    EMAIL_PROVIDER: "console",
    EMAIL_FROM: "noreply@wegrowhq.com",
    EMAIL_FROM_NAME: "WeGrowHQ",
    EMAIL_ENABLED: true,
    EMAIL_QUEUE_ENABLED: true,
  };

  const user = {
    id: "user_1",
    email: "dev@wegrowhq.com",
    emailVerifiedAt: null,
    passwordHash: "hashed",
    displayName: "Dev",
    avatarUrl: null,
    timezone: "UTC",
    notificationPreferences: {},
    twoFactorEnabled: false,
    twoFactorSecret: null,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    prisma = {
      user: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      session: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      passwordResetToken: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      emailVerificationToken: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      oAuthAccount: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    } as unknown as typeof prisma;

    jwtService = {
      signAsync: jest.fn().mockResolvedValue("access-token"),
    };

    emailDispatch = {
      sendPasswordReset: jest.fn().mockResolvedValue(undefined),
      sendEmailVerification: jest.fn().mockResolvedValue(undefined),
    };

    twoFactor = {
      createLoginChallengeToken: jest
        .fn()
        .mockResolvedValue("two-factor-challenge"),
      verifyLoginChallenge: jest.fn(),
    };

    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
      emailDispatch as unknown as EmailDispatchService,
      twoFactor as unknown as TwoFactorService,
      env,
    );
  });

  it("signs up a new user, creates a session, and sends verification email", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);
    jest.mocked(bcrypt.hash).mockResolvedValue("hashed-password" as never);
    jest.mocked(prisma.user.create).mockResolvedValue({
      ...user,
      passwordHash: "hashed-password",
    });
    jest
      .mocked(prisma.emailVerificationToken.updateMany)
      .mockResolvedValue({} as never);
    jest
      .mocked(prisma.emailVerificationToken.create)
      .mockResolvedValue({} as never);
    jest.mocked(prisma.session.create).mockResolvedValue({} as never);

    const result = await service.signup(
      {
        email: "dev@wegrowhq.com",
        password: "password123",
        displayName: "Dev",
      },
      {},
    );

    expect(result.accessToken).toBe("access-token");
    expect(result.user.email).toBe("dev@wegrowhq.com");
    expect(prisma.session.create).toHaveBeenCalled();
    expect(emailDispatch.sendEmailVerification).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "dev@wegrowhq.com",
        displayName: "Dev",
        verifyUrl: expect.stringContaining("/verify-email?token="),
      }),
    );
    // Dev token exposure is limited to NODE_ENV=development + EMAIL_PROVIDER=console
    expect(result.verificationToken).toBeUndefined();
  });

  it("rejects duplicate signup emails with a stable error code", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue(user);

    await expect(
      service.signup(
        {
          email: "dev@wegrowhq.com",
          password: "password123",
          displayName: "Dev",
        },
        {},
      ),
    ).rejects.toMatchObject({
      response: {
        code: AuthErrorCode.EMAIL_ALREADY_EXISTS,
        message: "An account with this email already exists",
      },
    });
  });

  it("logs in with valid credentials", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue(user);
    jest.mocked(bcrypt.compare).mockResolvedValue(true as never);
    jest.mocked(prisma.session.create).mockResolvedValue({} as never);

    const result = await service.login(
      { email: "dev@wegrowhq.com", password: "password123" },
      {},
    );

    expect("requiresTwoFactor" in result).toBe(false);
    if ("requiresTwoFactor" in result) return;
    expect(result.user.id).toBe("user_1");
    expect(result.refreshToken).toEqual(expect.any(String));
  });

  it("returns a 2FA challenge when two-factor is enabled", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue({
      ...user,
      twoFactorEnabled: true,
      twoFactorSecret: "encrypted",
    });
    jest.mocked(bcrypt.compare).mockResolvedValue(true as never);

    const result = await service.login(
      { email: "dev@wegrowhq.com", password: "password123" },
      {},
    );

    expect(result).toEqual({
      requiresTwoFactor: true,
      twoFactorToken: "two-factor-challenge",
    });
    expect(prisma.session.create).not.toHaveBeenCalled();
  });

  it("rejects invalid login credentials with a stable error code", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue(user);
    jest.mocked(bcrypt.compare).mockResolvedValue(false as never);

    try {
      await service.login(
        { email: "dev@wegrowhq.com", password: "wrong-password" },
        {},
      );
      fail("Expected login to throw");
    } catch (error) {
      expect(getAuthErrorBody(error)).toEqual({
        code: AuthErrorCode.INVALID_CREDENTIALS,
        message: "Invalid email or password",
      });
    }
  });

  it("rotates refresh tokens", async () => {
    const refreshToken = "refresh-token";
    jest.mocked(prisma.session.findUnique).mockResolvedValue({
      id: "session_1",
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      userAgent: null,
      ipAddress: null,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: new Date(),
      user,
    } as never);
    jest.mocked(prisma.session.update).mockResolvedValue({} as never);
    jest.mocked(prisma.session.create).mockResolvedValue({} as never);

    const result = await service.refresh(refreshToken, {});

    expect(prisma.session.update).toHaveBeenCalledWith({
      where: { id: "session_1" },
      data: { revokedAt: expect.any(Date) },
    });
    expect(result.accessToken).toBe("access-token");
  });

  it("rejects invalid reset tokens with a stable error code", async () => {
    jest.mocked(prisma.passwordResetToken.findUnique).mockResolvedValue(null);

    await expect(
      service.resetPassword({ token: "bad-token", password: "password123" }),
    ).rejects.toEqual(AuthErrors.invalidResetToken());
  });

  it("creates a user from a new Google OAuth profile", async () => {
    jest.mocked(prisma.oAuthAccount.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.user.create).mockResolvedValue({
      ...user,
      passwordHash: null,
      emailVerifiedAt: new Date("2025-01-01T00:00:00.000Z"),
      avatarUrl: "https://example.com/avatar.png",
    });
    jest.mocked(prisma.session.create).mockResolvedValue({} as never);

    const result = await service.loginWithOAuth(
      {
        provider: "google",
        providerUserId: "google-1",
        email: "dev@wegrowhq.com",
        displayName: "Dev",
        avatarUrl: "https://example.com/avatar.png",
        emailVerified: true,
      },
      {},
    );

    expect("requiresTwoFactor" in result).toBe(false);
    if ("requiresTwoFactor" in result) return;
    expect(result.user.emailVerified).toBe(true);
    expect(prisma.user.create).toHaveBeenCalled();
  });

  it("links Google OAuth to an existing email account", async () => {
    jest.mocked(prisma.oAuthAccount.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.user.findUnique).mockResolvedValue(user);
    jest.mocked(prisma.oAuthAccount.create).mockResolvedValue({} as never);
    jest.mocked(prisma.user.update).mockResolvedValue({
      ...user,
      emailVerifiedAt: new Date("2025-01-02T00:00:00.000Z"),
    });
    jest.mocked(prisma.session.create).mockResolvedValue({} as never);

    const result = await service.loginWithOAuth(
      {
        provider: "google",
        providerUserId: "google-1",
        email: "dev@wegrowhq.com",
        displayName: "Dev",
        avatarUrl: null,
        emailVerified: true,
      },
      {},
    );

    expect(prisma.oAuthAccount.create).toHaveBeenCalledWith({
      data: {
        userId: user.id,
        provider: "google",
        providerUserId: "google-1",
      },
    });
    expect("requiresTwoFactor" in result).toBe(false);
    if ("requiresTwoFactor" in result) return;
    expect(result.user.id).toBe("user_1");
  });

  it("verifies email with a valid token", async () => {
    const verifiedUser = {
      ...user,
      emailVerifiedAt: new Date("2025-01-02T00:00:00.000Z"),
    };

    jest.mocked(prisma.emailVerificationToken.findUnique).mockResolvedValue({
      id: "evt_1",
      userId: user.id,
      tokenHash: hashToken("verify-token"),
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      createdAt: new Date(),
      user,
    } as never);
    jest.mocked(prisma.$transaction).mockResolvedValue([verifiedUser] as never);

    const profile = await service.verifyEmail({ token: "verify-token" });

    expect(profile.emailVerified).toBe(true);
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it("rejects invalid verification tokens", async () => {
    jest.mocked(prisma.emailVerificationToken.findUnique).mockResolvedValue(null);

    await expect(service.verifyEmail({ token: "bad" })).rejects.toEqual(
      AuthErrors.invalidVerificationToken(),
    );
  });

  it("changes password when current password is valid", async () => {
    jest.mocked(prisma.user.findUniqueOrThrow).mockResolvedValue(user);
    jest.mocked(bcrypt.compare).mockResolvedValue(true as never);
    jest.mocked(bcrypt.hash).mockResolvedValue("new-hash" as never);
    jest.mocked(prisma.user.update).mockResolvedValue({
      ...user,
      passwordHash: "new-hash",
    });
    jest.mocked(prisma.session.updateMany).mockResolvedValue({} as never);

    const profile = await service.changePassword(
      user.id,
      { currentPassword: "old-password", newPassword: "password123" },
      "keep-refresh",
    );

    expect(profile.hasPassword).toBe(true);
    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: {
        userId: user.id,
        revokedAt: null,
        refreshTokenHash: { not: hashToken("keep-refresh") },
      },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it("sets a password for OAuth-only accounts without current password", async () => {
    jest.mocked(prisma.user.findUniqueOrThrow).mockResolvedValue({
      ...user,
      passwordHash: null,
    });
    jest.mocked(bcrypt.hash).mockResolvedValue("new-hash" as never);
    jest.mocked(prisma.user.update).mockResolvedValue({
      ...user,
      passwordHash: "new-hash",
    });
    jest.mocked(prisma.session.updateMany).mockResolvedValue({} as never);

    const profile = await service.changePassword(user.id, {
      newPassword: "password123",
    });

    expect(profile.hasPassword).toBe(true);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { passwordHash: "new-hash" },
    });
  });

  it("requires current password when one already exists", async () => {
    jest.mocked(prisma.user.findUniqueOrThrow).mockResolvedValue(user);

    await expect(
      service.changePassword(user.id, { newPassword: "password123" }),
    ).rejects.toEqual(AuthErrors.currentPasswordRequired());
  });
});
