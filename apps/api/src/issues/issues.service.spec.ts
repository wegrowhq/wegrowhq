import { IssueErrorCode, defaultProjectSettings } from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { IssuesService } from "./issues.service";

describe("IssuesService", () => {
  let service: IssuesService;
  let prisma: {
    issue: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      count: jest.Mock;
    };
    issueLabel: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      count: jest.Mock;
    };
    issueLabelOnIssue: {
      deleteMany: jest.Mock;
      createMany: jest.Mock;
    };
    issueDependency: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      delete: jest.Mock;
    };
    projectIssueCounter: {
      upsert: jest.Mock;
    };
    issueActivity: {
      create: jest.Mock;
    };
    organizationMember: {
      findUnique: jest.Mock;
    };
    projectEpic: { findFirst: jest.Mock };
    projectMilestone: { findFirst: jest.Mock };
    projectComponent: { findFirst: jest.Mock };
    projectRelease: { findFirst: jest.Mock };
    $transaction: jest.Mock;
    $queryRaw: jest.Mock;
  };
  let orgs: { requireMembership: jest.Mock };
  let projects: { requireProject: jest.Mock };
  let audit: { record: jest.Mock };

  const project = {
    id: "proj_1",
    organizationId: "org_1",
    key: "AA",
    settings: defaultProjectSettings(),
  };

  const baseIssue = {
    id: "issue_1",
    organizationId: "org_1",
    projectId: "proj_1",
    number: 1,
    key: "AA-1",
    type: "TASK",
    title: "First issue",
    description: null,
    statusId: "backlog",
    priority: "MEDIUM",
    assigneeId: null,
    reporterId: "user_1",
    estimateHours: null,
    storyPoints: null,
    epicId: null,
    milestoneId: null,
    componentId: null,
    releaseId: null,
    parentIssueId: null,
    customFields: {},
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    assignee: null,
    reporter: {
      id: "user_1",
      email: "a@example.com",
      displayName: "Ada",
      avatarUrl: null,
    },
    labels: [],
  };

  beforeEach(() => {
    prisma = {
      issue: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      issueLabel: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        count: jest.fn(),
      },
      issueLabelOnIssue: {
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
      issueDependency: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        delete: jest.fn(),
      },
      projectIssueCounter: {
        upsert: jest.fn().mockResolvedValue({ projectId: "proj_1", nextNumber: 2 }),
      },
      issueActivity: {
        create: jest.fn().mockResolvedValue({ id: "act_1" }),
      },
      organizationMember: {
        findUnique: jest.fn(),
      },
      projectEpic: { findFirst: jest.fn() },
      projectMilestone: { findFirst: jest.fn() },
      projectComponent: { findFirst: jest.fn() },
      projectRelease: { findFirst: jest.fn() },
      $transaction: jest.fn(async (fn: (tx: typeof prisma) => unknown) =>
        fn(prisma),
      ),
      $queryRaw: jest.fn(),
    };
    orgs = {
      requireMembership: jest.fn().mockResolvedValue({ role: "OWNER" }),
    };
    projects = {
      requireProject: jest.fn().mockResolvedValue(project),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };

    service = new IssuesService(
      prisma as unknown as PrismaService,
      orgs as unknown as OrgsService,
      projects as unknown as ProjectsService,
      audit as unknown as AuditService,
    );
  });

  it("builds issue keys from project key and number", () => {
    expect(service.buildIssueKey("AA", 12)).toBe("AA-12");
  });

  it("creates an issue with allocated number and default status", async () => {
    jest.mocked(prisma.issue.create).mockResolvedValue(baseIssue as never);

    const result = await service.create("user_1", "org_1", "proj_1", {
      title: "First issue",
    });

    expect(result.key).toBe("AA-1");
    expect(result.number).toBe(1);
    expect(result.statusId).toBe("backlog");
    expect(result.parent).toBeNull();
    expect(result.subtasks).toEqual([]);
    expect(prisma.projectIssueCounter.upsert).toHaveBeenCalled();
    expect(prisma.issueActivity.create).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalled();
  });

  it("creates a subtask under a valid parent", async () => {
    jest.mocked(prisma.issue.findFirst).mockResolvedValue({
      id: "parent_1",
      parentIssueId: null,
    } as never);
    jest.mocked(prisma.issue.create).mockResolvedValue({
      ...baseIssue,
      id: "issue_2",
      number: 2,
      key: "AA-2",
      title: "Child",
      parentIssueId: "parent_1",
    } as never);

    const result = await service.create("user_1", "org_1", "proj_1", {
      title: "Child",
      parentIssueId: "parent_1",
    });

    expect(result.parentIssueId).toBe("parent_1");
    expect(prisma.issue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ parentIssueId: "parent_1" }),
      }),
    );
  });

  it("rejects nesting deeper than one level", async () => {
    jest.mocked(prisma.issue.findFirst).mockResolvedValue({
      id: "parent_1",
      parentIssueId: "grandparent_1",
    } as never);

    await expect(
      service.create("user_1", "org_1", "proj_1", {
        title: "Too deep",
        parentIssueId: "parent_1",
      }),
    ).rejects.toMatchObject({
      response: { code: IssueErrorCode.INVALID_PARENT },
    });
  });

  it("rejects invalid workflow status on create", async () => {
    await expect(
      service.create("user_1", "org_1", "proj_1", {
        title: "Bad status",
        statusId: "not-a-real-status",
      }),
    ).rejects.toMatchObject({
      response: { code: IssueErrorCode.INVALID_STATUS },
    });
  });

  it("uses full-text search ids when q is provided", async () => {
    jest.mocked(prisma.$queryRaw).mockResolvedValue([{ id: "issue_1" }]);
    jest.mocked(prisma.issue.findMany).mockResolvedValue([baseIssue] as never);

    const result = await service.list("user_1", "org_1", "proj_1", {
      q: "login bug",
    });

    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(prisma.issue.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { in: ["issue_1"] } }),
      }),
    );
    expect(result).toHaveLength(1);
  });

  it("adds a blocking dependency", async () => {
    const blocker = {
      id: "issue_a",
      key: "AA-1",
      title: "A",
      statusId: "backlog",
      type: "TASK",
    };
    const blocked = {
      id: "issue_b",
      key: "AA-2",
      title: "B",
      statusId: "backlog",
      type: "TASK",
    };

    jest
      .mocked(prisma.issue.findFirst)
      .mockResolvedValueOnce(blocked as never)
      .mockResolvedValueOnce(blocker as never);
    jest.mocked(prisma.issueDependency.create).mockResolvedValue({
      id: "dep_1",
      projectId: "proj_1",
      blockerIssueId: "issue_a",
      blockedIssueId: "issue_b",
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
    } as never);

    const result = await service.addDependency(
      "user_1",
      "org_1",
      "proj_1",
      "issue_b",
      { blockerIssueId: "issue_a" },
    );

    expect(result.id).toBe("dep_1");
    expect(result.blocker.key).toBe("AA-1");
    expect(result.blocked.key).toBe("AA-2");
    expect(prisma.issueActivity.create).toHaveBeenCalled();
  });

  it("rejects self-blocking dependencies", async () => {
    await expect(
      service.addDependency("user_1", "org_1", "proj_1", "issue_1", {
        blockerIssueId: "issue_1",
      }),
    ).rejects.toMatchObject({
      response: { code: IssueErrorCode.DEPENDENCY_INVALID },
    });
  });
});
