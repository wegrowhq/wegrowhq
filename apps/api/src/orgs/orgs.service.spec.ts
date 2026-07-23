import { OrgErrorCode } from "@wegrowhq/types";
import { PrismaService } from "../prisma/prisma.service";
import { EmailDispatchService } from "../email/email-dispatch.service";
import type { AppEnv } from "../config/env";
import { createOrganizationInviteToken, hashToken } from "../auth/auth.tokens";
import { OrgErrors } from "./org.errors";
import { OrgsService } from "./orgs.service";
import { isValidSlug, slugify } from "./org.slug";

describe("slugify", () => {
  it("normalizes names into url-safe slugs", () => {
    expect(slugify("  Acme Corp! ")).toBe("acme-corp");
    expect(isValidSlug("acme-corp")).toBe(true);
    expect(isValidSlug("Acme")).toBe(false);
  });
});

describe("OrgsService", () => {
  let service: OrgsService;
  let prisma: {
    organization: {
      create: jest.Mock;
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      update: jest.Mock;
    };
    organizationMember: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
    };
    organizationInvite: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    user: {
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let emailDispatch: { sendOrganizationInvite: jest.Mock };
  const env = {
    NODE_ENV: "development",
    EMAIL_PROVIDER: "console",
    WEB_ORIGIN: "http://localhost:3000",
  } as AppEnv;

  const org = {
    id: "org_1",
    name: "Acme",
    slug: "acme",
    logoUrl: null,
    settings: {},
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    workspaces: [
      {
        id: "ws_1",
        organizationId: "org_1",
        name: "Default",
        slug: "default",
        createdAt: new Date("2025-01-01T00:00:00.000Z"),
        updatedAt: new Date("2025-01-01T00:00:00.000Z"),
      },
    ],
    _count: { members: 1 },
  };

  beforeEach(() => {
    prisma = {
      organization: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
      },
      organizationMember: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      organizationInvite: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      $transaction: jest.fn(async (fn: (tx: typeof prisma) => unknown) =>
        fn(prisma),
      ),
    };
    emailDispatch = {
      sendOrganizationInvite: jest.fn().mockResolvedValue(undefined),
    };

    service = new OrgsService(
      prisma as unknown as PrismaService,
      emailDispatch as unknown as EmailDispatchService,
      { record: jest.fn().mockResolvedValue(undefined) } as never,
      env,
    );
  });

  it("creates an organization with owner membership and default workspace", async () => {
    jest.mocked(prisma.organization.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.organization.create).mockResolvedValue(org as never);

    const result = await service.create("user_1", { name: "Acme" });

    expect(result.slug).toBe("acme");
    expect(result.role).toBe("OWNER");
    expect(result.workspaces[0]?.slug).toBe("default");
    expect(prisma.organization.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          members: { create: { userId: "user_1", role: "OWNER" } },
        }),
      }),
    );
  });

  it("lists organizations for the current user", async () => {
    jest.mocked(prisma.organizationMember.findMany).mockResolvedValue([
      {
        role: "OWNER",
        organization: org,
      },
    ] as never);

    const result = await service.listForUser("user_1");

    expect(result).toEqual([
      expect.objectContaining({
        id: "org_1",
        role: "OWNER",
        slug: "acme",
      }),
    ]);
  });

  it("rejects access when the user is not a member", async () => {
    jest.mocked(prisma.organizationMember.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.organization.findUnique).mockResolvedValue(org as never);

    await expect(service.getForUser("user_2", "org_1")).rejects.toMatchObject({
      response: { code: OrgErrorCode.NOT_A_MEMBER },
    });
  });

  it("rejects invalid slugs", async () => {
    await expect(
      service.create("user_1", { name: "Acme", slug: "BAD SLUG" }),
    ).rejects.toEqual(OrgErrors.invalidSlug());
  });

  it("creates an invite and emails the recipient", async () => {
    jest.mocked(prisma.organizationMember.findUnique).mockResolvedValue({
      id: "mem_1",
      organizationId: "org_1",
      userId: "user_1",
      role: "OWNER",
    } as never);
    jest
      .mocked(prisma.organization.findUniqueOrThrow)
      .mockResolvedValue(org as never);
    jest.mocked(prisma.user.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.organizationInvite.updateMany).mockResolvedValue({
      count: 0,
    } as never);
    jest.mocked(prisma.organizationInvite.create).mockResolvedValue({
      id: "inv_1",
      organizationId: "org_1",
      email: "new@example.com",
      role: "DEVELOPER",
      tokenHash: "hash",
      invitedById: "user_1",
      expiresAt: new Date(Date.now() + 86_400_000),
      acceptedAt: null,
      revokedAt: null,
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
    } as never);
    jest.mocked(prisma.user.findUniqueOrThrow).mockResolvedValue({
      id: "user_1",
      displayName: "Owner",
    } as never);

    const result = await service.createInvite("user_1", "org_1", {
      email: "New@Example.com",
      role: "DEVELOPER",
    });

    expect(result.invite.email).toBe("new@example.com");
    expect(result.invite.status).toBe("pending");
    expect(result.inviteToken).toBeDefined();
    expect(emailDispatch.sendOrganizationInvite).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "new@example.com",
        organizationName: "Acme",
        inviterName: "Owner",
      }),
    );
  });

  it("accepts an invite for the matching email", async () => {
    const token = createOrganizationInviteToken();
    const invite = {
      id: "inv_1",
      organizationId: "org_1",
      email: "new@example.com",
      role: "DEVELOPER" as const,
      tokenHash: hashToken(token),
      invitedById: "user_1",
      expiresAt: new Date(Date.now() + 86_400_000),
      acceptedAt: null,
      revokedAt: null,
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
      organization: org,
    };

    jest.mocked(prisma.organizationInvite.findUnique).mockResolvedValue(
      invite as never,
    );
    jest.mocked(prisma.user.findUniqueOrThrow).mockResolvedValue({
      id: "user_2",
      email: "new@example.com",
    } as never);
    jest
      .mocked(prisma.organizationMember.findUnique)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "mem_2",
        organizationId: "org_1",
        userId: "user_2",
        role: "DEVELOPER",
      } as never);
    jest
      .mocked(prisma.organization.findUniqueOrThrow)
      .mockResolvedValue(org as never);
    jest.mocked(prisma.organizationMember.create).mockResolvedValue({} as never);
    jest.mocked(prisma.organizationInvite.update).mockResolvedValue({
      ...invite,
      acceptedAt: new Date(),
    } as never);

    const result = await service.acceptInvite("user_2", { token });

    expect(result.role).toBe("DEVELOPER");
    expect(prisma.organizationMember.create).toHaveBeenCalledWith({
      data: {
        organizationId: "org_1",
        userId: "user_2",
        role: "DEVELOPER",
      },
    });
  });

  it("rejects invite accept when emails do not match", async () => {
    const token = createOrganizationInviteToken();
    jest.mocked(prisma.organizationInvite.findUnique).mockResolvedValue({
      id: "inv_1",
      organizationId: "org_1",
      email: "new@example.com",
      role: "DEVELOPER",
      tokenHash: hashToken(token),
      invitedById: "user_1",
      expiresAt: new Date(Date.now() + 86_400_000),
      acceptedAt: null,
      revokedAt: null,
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
      organization: org,
    } as never);
    jest.mocked(prisma.user.findUniqueOrThrow).mockResolvedValue({
      id: "user_2",
      email: "other@example.com",
    } as never);

    await expect(
      service.acceptInvite("user_2", { token }),
    ).rejects.toMatchObject({
      response: { code: OrgErrorCode.INVITE_EMAIL_MISMATCH },
    });
  });
});
