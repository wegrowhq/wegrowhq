import { ProjectErrorCode } from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectStructureService } from "./project-structure.service";
import { ProjectsService } from "./projects.service";

describe("ProjectStructureService", () => {
  let service: ProjectStructureService;
  let prisma: {
    projectEpic: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    projectMilestone: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    projectRelease: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    projectComponent: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
    };
  };
  let orgs: { requireMembership: jest.Mock };
  let projects: { requireProject: jest.Mock };
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      projectEpic: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      projectMilestone: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      projectRelease: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      projectComponent: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    orgs = {
      requireMembership: jest.fn().mockResolvedValue({ role: "OWNER" }),
    };
    projects = {
      requireProject: jest.fn().mockResolvedValue({ id: "proj_1" }),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };

    service = new ProjectStructureService(
      prisma as unknown as PrismaService,
      orgs as unknown as OrgsService,
      projects as unknown as ProjectsService,
      audit as unknown as AuditService,
    );
  });

  it("returns empty structure for a project", async () => {
    const result = await service.getStructure("user_1", "org_1", "proj_1");
    expect(result).toEqual({
      epics: [],
      milestones: [],
      releases: [],
      components: [],
    });
  });

  it("creates an epic", async () => {
    jest.mocked(prisma.projectEpic.create).mockResolvedValue({
      id: "epic_1",
      projectId: "proj_1",
      name: "Onboarding",
      description: null,
      status: "PLANNED",
      sortOrder: 0,
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
      updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    } as never);

    const result = await service.createEpic("user_1", "org_1", "proj_1", {
      name: "Onboarding",
    });

    expect(result.name).toBe("Onboarding");
    expect(audit.record).toHaveBeenCalled();
  });

  it("rejects update when epic is missing", async () => {
    await expect(
      service.updateEpic("user_1", "org_1", "proj_1", "missing", {
        name: "X",
      }),
    ).rejects.toMatchObject({
      response: { code: ProjectErrorCode.STRUCTURE_ITEM_NOT_FOUND },
    });
  });
});
