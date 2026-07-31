import { IssueActivityAction, IssueErrorCode } from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import { IssueCommentsService } from "./issue-comments.service";

describe("IssueCommentsService", () => {
  let service: IssueCommentsService;
  let prisma: {
    issue: { findFirst: jest.Mock };
    issueComment: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    issueActivity: {
      create: jest.Mock;
      findMany: jest.Mock;
    };
    organizationMember: {
      count: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let orgs: { requireMembership: jest.Mock };
  let projects: { requireProject: jest.Mock };
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      issue: {
        findFirst: jest.fn().mockResolvedValue({ id: "issue_1" }),
      },
      issueComment: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      issueActivity: {
        create: jest.fn().mockResolvedValue({ id: "act_1" }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      organizationMember: {
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn(async (fn: (tx: typeof prisma) => unknown) =>
        fn(prisma),
      ),
    };
    orgs = {
      requireMembership: jest.fn().mockResolvedValue({ role: "OWNER" }),
    };
    projects = {
      requireProject: jest.fn().mockResolvedValue({ id: "proj_1" }),
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };

    service = new IssueCommentsService(
      prisma as unknown as PrismaService,
      orgs as unknown as OrgsService,
      projects as unknown as ProjectsService,
      audit as unknown as AuditService,
    );
  });

  it("creates a comment and activity event", async () => {
    jest.mocked(prisma.issueComment.create).mockResolvedValue({
      id: "c1",
      issueId: "issue_1",
      authorId: "user_1",
      body: "<p>Hello</p>",
      mentionedUserIds: [],
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
      updatedAt: new Date("2025-01-01T00:00:00.000Z"),
      author: {
        id: "user_1",
        email: "a@example.com",
        displayName: "Ada",
        avatarUrl: null,
      },
    } as never);

    const result = await service.createComment(
      "user_1",
      "org_1",
      "proj_1",
      "issue_1",
      { body: "<p>Hello</p>" },
    );

    expect(result.body).toBe("<p>Hello</p>");
    expect(prisma.issueActivity.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: IssueActivityAction.COMMENT_CREATED,
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalled();
  });

  it("rejects editing someone else's comment", async () => {
    jest.mocked(prisma.issueComment.findFirst).mockResolvedValue({
      id: "c1",
      issueId: "issue_1",
      authorId: "other",
      body: "Nope",
    } as never);

    await expect(
      service.updateComment("user_1", "org_1", "proj_1", "issue_1", "c1", {
        body: "Edited",
      }),
    ).rejects.toMatchObject({
      response: { code: IssueErrorCode.COMMENT_FORBIDDEN },
    });
  });

  it("lists activity for an issue", async () => {
    jest.mocked(prisma.issueActivity.findMany).mockResolvedValue([
      {
        id: "a1",
        issueId: "issue_1",
        action: IssueActivityAction.CREATED,
        metadata: {},
        createdAt: new Date("2025-01-01T00:00:00.000Z"),
        actor: {
          id: "user_1",
          email: "a@example.com",
          displayName: "Ada",
          avatarUrl: null,
        },
      },
    ] as never);

    const result = await service.listActivity(
      "user_1",
      "org_1",
      "proj_1",
      "issue_1",
    );

    expect(result).toHaveLength(1);
    expect(result[0]?.action).toBe(IssueActivityAction.CREATED);
  });
});
