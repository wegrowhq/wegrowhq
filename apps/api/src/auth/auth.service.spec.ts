import { AuthErrorCode } from "@wegrowhq/types";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import type { AppEnv } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { AuthErrors, getAuthErrorBody } from "./auth.errors";
import { AuthService } from "./auth.service";
import { hashToken } from "./auth.tokens";
import { EmailDispatchService } from "../email/email-dispatch.service";

jest.mock("bcrypt");

describe("AuthService", () => {
  let service: AuthService;
  let prisma: jest.Mocked<
    Pick<
      PrismaService,
      | "user"
      | "session"
      | "passwordResetToken"
      | "$transaction"
    >
  >;
  let jwtService: jest.Mocked<Pick<JwtService, "signAsync">>;
  let emailDispatch: jest.Mocked<Pick<EmailDispatchService, "sendPasswordReset">>;
  const env: AppEnv = {
    NODE_ENV: "test",
    PORT: 4000,
    WEB_ORIGIN: "http://localhost:3000",
    DATABASE_URL: "postgresql://test",
    JWT_ACCESS_SECRET: "test-secret-at-least-32-characters-long",
    JWT_ACCESS_TTL_SECONDS: 900,
    JWT_REFRESH_TTL_SECONDS: 604800,
    REFRESH_COOKIE_NAME: "wegrowhq_refresh",
    COOKIE_SECURE: false,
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
      $transaction: jest.fn(),
    } as unknown as typeof prisma;

    jwtService = {
      signAsync: jest.fn().mockResolvedValue("access-token"),
    };

    emailDispatch = {
      sendPasswordReset: jest.fn().mockResolvedValue(undefined),
    };

    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
      emailDispatch as unknown as EmailDispatchService,
      env,
    );
  });

  it("signs up a new user and creates a session", async () => {
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);
    jest.mocked(bcrypt.hash).mockResolvedValue("hashed-password" as never);
    jest.mocked(prisma.user.create).mockResolvedValue({
      ...user,
      passwordHash: "hashed-password",
    });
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

    expect(result.user.id).toBe("user_1");
    expect(result.refreshToken).toEqual(expect.any(String));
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
});
