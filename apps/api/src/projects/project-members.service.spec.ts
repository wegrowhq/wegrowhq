import { ProjectErrorCode } from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { PermissionsService } from "../rbac/permissions.service";
import { ProjectMembersService } from "./project-members.service";
import { ProjectsService } from "./projects.service";

describe("ProjectMembersService", () => {
  let service: ProjectMembersService;
  let prisma: {
    projectMember: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    organizationMember: {
      findUnique: jest.Mock;
    };
  };
  let orgs: { requireMembership: jest.Mock };
  let projects: { requireProject: jest.Mock };
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      projectMember: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      organizationMember: {
        findUnique: jest.fn(),
      },
    };
    orgs = {
      requireMembership: jest.fn().mockResolvedValue({ role: "OWNER" }),
    };
    projects = {
      requireProject: jest.fn().mockResolvedValue({ id: "proj_1" }),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };

    service = new ProjectMembersService(
      prisma as unknown as PrismaService,
      orgs as unknown as OrgsService,
      projects as unknown as ProjectsService,
      new PermissionsService(),
      audit as unknown as AuditService,
    );
  });

  it("adds an org member to a project", async () => {
    jest.mocked(prisma.organizationMember.findUnique).mockResolvedValue({
      role: "DEVELOPER",
    } as never);
    jest.mocked(prisma.projectMember.create).mockResolvedValue({
      id: "pm_1",
      projectId: "proj_1",
      userId: "user_2",
      role: "DEVELOPER",
      permissionOverrides: [],
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
      updatedAt: new Date("2025-01-01T00:00:00.000Z"),
      user: {
        id: "user_2",
        email: "dev@example.com",
        displayName: "Dev",
        avatarUrl: null,
      },
    } as never);

    const result = await service.add("user_1", "org_1", "proj_1", {
      userId: "user_2",
      role: "DEVELOPER",
    });

    expect(result.email).toBe("dev@example.com");
    expect(audit.record).toHaveBeenCalled();
  });

  it("rejects users who are not org members", async () => {
    jest.mocked(prisma.organizationMember.findUnique).mockResolvedValue(null);

    await expect(
      service.add("user_1", "org_1", "proj_1", { userId: "user_x" }),
    ).rejects.toMatchObject({
      response: { code: ProjectErrorCode.MEMBER_NOT_ORG_MEMBER },
    });
  });
});
