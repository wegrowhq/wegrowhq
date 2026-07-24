import { ProjectErrorCode } from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { isValidKey, keyify, slugify } from "./project.key";
import { resolveProjectTemplate } from "./project-templates";
import { ProjectsService } from "./projects.service";

describe("project key helpers", () => {
  it("derives keys from names", () => {
    expect(keyify("Acme App")).toBe("AA");
    expect(keyify("Platform")).toBe("PLATFORM");
    expect(isValidKey("ACME")).toBe(true);
    expect(isValidKey("acme")).toBe(false);
  });

  it("slugifies names", () => {
    expect(slugify("  Acme App! ")).toBe("acme-app");
  });
});

describe("project templates", () => {
  it("resolves builtin templates", () => {
    expect(resolveProjectTemplate("software-product").name).toBe(
      "Software product",
    );
  });

  it("rejects unknown templates", () => {
    try {
      resolveProjectTemplate("nope");
      fail("expected templateNotFound");
    } catch (error) {
      expect(
        (error as { getResponse: () => { code: string } }).getResponse().code,
      ).toBe(ProjectErrorCode.TEMPLATE_NOT_FOUND);
    }
  });
});

describe("ProjectsService", () => {
  let service: ProjectsService;
  let prisma: {
    project: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    projectEpic: { createMany: jest.Mock };
    projectMilestone: { createMany: jest.Mock };
    projectRelease: { createMany: jest.Mock };
    projectComponent: { createMany: jest.Mock };
    workspace: {
      findFirst: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let orgs: { requireMembership: jest.Mock };
  let audit: { record: jest.Mock };

  const workspace = {
    id: "ws_1",
    organizationId: "org_1",
    name: "Default",
    slug: "default",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const project = {
    id: "proj_1",
    organizationId: "org_1",
    workspaceId: "ws_1",
    name: "Acme App",
    key: "AA",
    slug: "acme-app",
    description: null,
    status: "ACTIVE" as const,
    settings: {},
    createdById: "user_1",
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    workspace: { id: "ws_1", name: "Default", slug: "default" },
  };

  beforeEach(() => {
    prisma = {
      project: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      projectEpic: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      projectMilestone: {
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      projectRelease: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      projectComponent: {
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      workspace: {
        findFirst: jest.fn(),
      },
      $transaction: jest.fn(async (fn: (tx: typeof prisma) => unknown) =>
        fn(prisma),
      ),
    };
    orgs = {
      requireMembership: jest.fn().mockResolvedValue({ role: "OWNER" }),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };

    service = new ProjectsService(
      prisma as unknown as PrismaService,
      orgs as unknown as OrgsService,
      audit as unknown as AuditService,
    );
  });

  it("creates a project in the default workspace", async () => {
    jest.mocked(prisma.workspace.findFirst).mockResolvedValue(workspace as never);
    jest.mocked(prisma.project.findFirst).mockResolvedValue(null);
    jest.mocked(prisma.project.create).mockResolvedValue(project as never);

    const result = await service.create("user_1", "org_1", {
      name: "Acme App",
    });

    expect(result.key).toBe("AA");
    expect(result.slug).toBe("acme-app");
    expect(result.workspaceName).toBe("Default");
    expect(result.settings.workflow?.statuses.length).toBeGreaterThan(0);
    expect(prisma.project.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          settings: expect.objectContaining({
            workflow: expect.any(Object),
            customFields: [],
          }),
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalled();
  });

  it("applies a software-product template on create", async () => {
    jest.mocked(prisma.workspace.findFirst).mockResolvedValue(workspace as never);
    jest.mocked(prisma.project.findFirst).mockResolvedValue(null);
    jest.mocked(prisma.project.create).mockResolvedValue({
      ...project,
      settings: { templateId: "software-product" },
    } as never);

    await service.create("user_1", "org_1", {
      name: "Acme App",
      templateId: "software-product",
    });

    expect(prisma.projectEpic.createMany).toHaveBeenCalled();
    expect(prisma.projectMilestone.createMany).toHaveBeenCalled();
    expect(prisma.projectRelease.createMany).toHaveBeenCalled();
    expect(prisma.projectComponent.createMany).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledTimes(2);
  });

  it("rejects invalid keys", async () => {
    await expect(
      service.create("user_1", "org_1", {
        name: "Acme",
        key: "1BAD",
      }),
    ).rejects.toMatchObject({
      response: { code: ProjectErrorCode.INVALID_KEY },
    });
  });

  it("lists projects for an organization", async () => {
    jest.mocked(prisma.project.findMany).mockResolvedValue([project] as never);

    const result = await service.listForOrg("user_1", "org_1");

    expect(result).toHaveLength(1);
    expect(result[0]?.key).toBe("AA");
  });

  it("returns not found for missing projects", async () => {
    jest.mocked(prisma.project.findFirst).mockResolvedValue(null);

    await expect(
      service.getForOrg("user_1", "org_1", "missing"),
    ).rejects.toMatchObject({
      response: { code: ProjectErrorCode.NOT_FOUND },
    });
  });

  it("lists builtin templates", () => {
    const templates = service.listTemplates();
    expect(templates.some((template) => template.id === "blank")).toBe(true);
    expect(
      templates.some((template) => template.id === "software-product"),
    ).toBe(true);
  });
});
