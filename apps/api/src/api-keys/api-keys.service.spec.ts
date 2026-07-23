import {
  DEFAULT_API_KEY_SCOPES,
  OrgErrorCode,
  Permission,
} from "@wegrowhq/types";
import { hashToken } from "../auth/auth.tokens";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { PermissionsService } from "../rbac/permissions.service";
import { API_KEY_PREFIX } from "./api-key.constants";
import { ApiKeysService } from "./api-keys.service";

describe("ApiKeysService", () => {
  let service: ApiKeysService;
  let prisma: {
    organizationApiKey: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let orgs: { requireMembership: jest.Mock };
  const permissions = new PermissionsService();

  beforeEach(() => {
    prisma = {
      organizationApiKey: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    orgs = {
      requireMembership: jest.fn().mockResolvedValue({
        role: "OWNER",
      }),
    };

    service = new ApiKeysService(
      prisma as unknown as PrismaService,
      orgs as unknown as OrgsService,
      permissions,
      { record: jest.fn().mockResolvedValue(undefined) } as never,
    );
  });

  it("creates an API key and returns the secret once", async () => {
    jest.mocked(prisma.organizationApiKey.create).mockImplementation(
      async ({ data }) =>
        ({
          id: "key_1",
          organizationId: "org_1",
          name: data.name,
          keyPrefix: data.keyPrefix,
          keyHash: data.keyHash,
          scopes: data.scopes,
          createdById: data.createdById,
          lastUsedAt: null,
          expiresAt: null,
          revokedAt: null,
          createdAt: new Date("2025-01-01T00:00:00.000Z"),
        }) as never,
    );

    const result = await service.create("user_1", "org_1", {
      name: "CI",
    });

    expect(result.secret.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(result.apiKey.keyPrefix).toBe(
      result.secret.slice(0, API_KEY_PREFIX.length + 8),
    );
    expect(result.apiKey.scopes).toEqual([...DEFAULT_API_KEY_SCOPES]);
    expect(prisma.organizationApiKey.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          keyHash: hashToken(result.secret),
        }),
      }),
    );
  });

  it("rejects scopes the creator does not have", async () => {
    orgs.requireMembership.mockResolvedValue({ role: "DEVELOPER" });

    await expect(
      service.create("user_1", "org_1", {
        name: "CI",
        scopes: [Permission.ORG_DELETE],
      }),
    ).rejects.toMatchObject({
      response: { code: OrgErrorCode.INVALID_API_KEY_SCOPES },
    });
  });

  it("authenticates a valid API key", async () => {
    const secret = `${API_KEY_PREFIX}${"a".repeat(43)}`;
    jest.mocked(prisma.organizationApiKey.findUnique).mockResolvedValue({
      id: "key_1",
      organizationId: "org_1",
      name: "CI",
      keyPrefix: secret.slice(0, 13),
      keyHash: hashToken(secret),
      scopes: [Permission.ORG_READ],
      createdById: "user_1",
      lastUsedAt: null,
      expiresAt: null,
      revokedAt: null,
      createdAt: new Date(),
      createdBy: { id: "user_1", email: "owner@example.com" },
    } as never);

    const principal = await service.authenticate(secret);

    expect(principal).toEqual(
      expect.objectContaining({
        sub: "user_1",
        email: "owner@example.com",
        orgId: "org_1",
        apiKeyId: "key_1",
        permissions: [Permission.ORG_READ],
      }),
    );
  });

  it("rejects revoked API keys during authentication", async () => {
    const secret = `${API_KEY_PREFIX}${"b".repeat(43)}`;
    jest.mocked(prisma.organizationApiKey.findUnique).mockResolvedValue({
      id: "key_1",
      organizationId: "org_1",
      revokedAt: new Date(),
      expiresAt: null,
      scopes: [],
      createdById: "user_1",
      createdBy: { id: "user_1", email: "owner@example.com" },
    } as never);

    await expect(service.authenticate(secret)).resolves.toBeNull();
  });
});
