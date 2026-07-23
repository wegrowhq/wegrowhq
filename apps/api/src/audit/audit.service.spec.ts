import { AuditAction } from "@wegrowhq/types";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "./audit.service";

describe("AuditService", () => {
  let service: AuditService;
  let prisma: {
    auditEvent: {
      create: jest.Mock;
      findMany: jest.Mock;
    };
    organizationMember: {
      findUnique: jest.Mock;
    };
    organization: {
      findUnique: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      auditEvent: {
        create: jest.fn().mockResolvedValue({}),
        findMany: jest.fn(),
      },
      organizationMember: {
        findUnique: jest.fn().mockResolvedValue({ role: "OWNER" }),
      },
      organization: {
        findUnique: jest.fn(),
      },
    };
    service = new AuditService(prisma as unknown as PrismaService);
  });

  it("records an audit event", async () => {
    await service.record({
      organizationId: "org_1",
      actorUserId: "user_1",
      action: AuditAction.ORG_CREATED,
      resourceType: "organization",
      resourceId: "org_1",
      metadata: { slug: "acme" },
    });

    expect(prisma.auditEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: "org_1",
        actorUserId: "user_1",
        action: AuditAction.ORG_CREATED,
        metadata: { slug: "acme" },
      }),
    });
  });

  it("swallows record failures", async () => {
    prisma.auditEvent.create.mockRejectedValue(new Error("db down"));

    await expect(
      service.record({
        action: AuditAction.ORG_UPDATED,
        organizationId: "org_1",
      }),
    ).resolves.toBeUndefined();
  });

  it("lists events for an organization with pagination cursor", async () => {
    jest.mocked(prisma.auditEvent.findMany).mockResolvedValue([
      {
        id: "evt_1",
        organizationId: "org_1",
        action: AuditAction.ORG_CREATED,
        actorUserId: "user_1",
        actorApiKeyId: null,
        resourceType: "organization",
        resourceId: "org_1",
        metadata: {},
        createdAt: new Date("2025-01-02T00:00:00.000Z"),
        actorUser: {
          displayName: "Owner",
          email: "owner@example.com",
        },
      },
      {
        id: "evt_2",
        organizationId: "org_1",
        action: AuditAction.ORG_UPDATED,
        actorUserId: "user_1",
        actorApiKeyId: null,
        resourceType: "organization",
        resourceId: "org_1",
        metadata: {},
        createdAt: new Date("2025-01-01T00:00:00.000Z"),
        actorUser: {
          displayName: "Owner",
          email: "owner@example.com",
        },
      },
    ] as never);

    const result = await service.listForOrg("user_1", "org_1", { limit: 1 });

    expect(result.events).toHaveLength(1);
    expect(result.events[0]?.action).toBe(AuditAction.ORG_CREATED);
    expect(result.nextCursor).toBe("evt_1");
  });
});
