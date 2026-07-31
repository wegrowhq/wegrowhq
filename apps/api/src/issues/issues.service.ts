import { Injectable } from "@nestjs/common";
import type { Issue, IssueLabel } from "@wegrowhq/db";
import { Prisma } from "@wegrowhq/db";
import {
  AuditAction,
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  IssueActivityAction,
  normalizeProjectSettings,
  type CustomFieldDefinition,
  type IssueDependencyView,
  type IssueDetail,
  type IssueLabelView,
  type IssueLinkSummary,
  type IssuePriority,
  type IssueSummary,
  type IssueType,
  type IssueUserSummary,
  type ListIssuesQuery,
} from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import type {
  CreateIssueDependencyDto,
  CreateIssueDto,
  CreateIssueLabelDto,
  UpdateIssueDto,
  UpdateIssueLabelDto,
} from "./dto/issue.dto";
import { IssueErrors } from "./issue.errors";
import { sanitizeRichText } from "./rich-text";

type UserSelect = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
};

type IssueLinkRow = {
  id: string;
  key: string;
  title: string;
  statusId: string;
  type: IssueType;
};

type IssueWithRelations = Issue & {
  assignee: UserSelect | null;
  reporter?: UserSelect | null;
  labels: Array<{ label: IssueLabel }>;
};

const userSelect = {
  id: true,
  email: true,
  displayName: true,
  avatarUrl: true,
} as const;

const issueLinkSelect = {
  id: true,
  key: true,
  title: true,
  statusId: true,
  type: true,
} as const;

@Injectable()
export class IssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgs: OrgsService,
    private readonly projects: ProjectsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    userId: string,
    organizationId: string,
    projectId: string,
    query: ListIssuesQuery = {},
  ): Promise<IssueSummary[]> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const where: Prisma.IssueWhereInput = {
      organizationId,
      projectId,
      ...(query.statusId ? { statusId: query.statusId } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
      ...(query.labelId
        ? { labels: { some: { labelId: query.labelId } } }
        : {}),
      ...(query.rootOnly ? { parentIssueId: null } : {}),
      ...(query.parentIssueId
        ? { parentIssueId: query.parentIssueId }
        : {}),
    };

    const search = query.q?.trim();
    if (search) {
      const matched = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT DISTINCT i.id
        FROM issues i
        LEFT JOIN issue_comments c ON c.issue_id = i.id
        WHERE i.organization_id = ${organizationId}
          AND i.project_id = ${projectId}
          AND (
            i.search_vector @@ plainto_tsquery('english', ${search})
            OR c.search_vector @@ plainto_tsquery('english', ${search})
          )
      `;

      if (matched.length === 0) {
        return [];
      }

      where.id = { in: matched.map((row) => row.id) };
    }

    const issues = await this.prisma.issue.findMany({
      where,
      include: {
        assignee: { select: userSelect },
        labels: { include: { label: true } },
      },
      orderBy: [{ number: "desc" }],
    });

    return issues.map((issue) => this.toSummary(issue));
  }

  async get(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
  ): Promise<IssueDetail> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const issue = await this.prisma.issue.findFirst({
      where: { id: issueId, projectId, organizationId },
      include: {
        assignee: { select: userSelect },
        reporter: { select: userSelect },
        labels: { include: { label: true } },
      },
    });

    if (!issue) {
      throw IssueErrors.notFound();
    }

    return this.toDetail(issue);
  }

  async create(
    userId: string,
    organizationId: string,
    projectId: string,
    dto: CreateIssueDto,
  ): Promise<IssueDetail> {
    await this.orgs.requireMembership(userId, organizationId);
    const project = await this.projects.requireProject(
      organizationId,
      projectId,
    );

    const settings = normalizeProjectSettings(project.settings);
    const statusId =
      dto.statusId?.trim() ||
      settings.workflow?.statuses.find((status) => status.category === "TODO")
        ?.id ||
      settings.workflow?.statuses[0]?.id;

    if (!statusId || !this.isValidStatus(settings, statusId)) {
      throw IssueErrors.invalidStatus();
    }

    const type = (dto.type ?? "TASK") as IssueType;
    if (!ISSUE_TYPES.includes(type)) {
      throw IssueErrors.invalidType();
    }

    const priority = (dto.priority ?? "MEDIUM") as IssuePriority;
    if (!ISSUE_PRIORITIES.includes(priority)) {
      throw IssueErrors.invalidPriority();
    }

    if (dto.assigneeId) {
      await this.requireOrgMember(organizationId, dto.assigneeId);
    }

    await this.validateStructureRefs(projectId, dto);
    const parentIssueId = await this.resolveParentIssueId(
      projectId,
      null,
      dto.parentIssueId,
    );
    const labelIds = dto.labelIds ?? [];
    await this.validateLabelIds(projectId, labelIds);

    const customFields = this.normalizeCustomFieldValues(
      settings.customFields ?? [],
      dto.customFields ?? {},
    );

    const issue = await this.prisma.$transaction(async (tx) => {
      const number = await this.allocateNumber(tx, projectId);
      const key = `${project.key}-${number}`;

      const created = await tx.issue.create({
        data: {
          organizationId,
          projectId,
          number,
          key,
          type,
          title: dto.title.trim(),
          description: dto.description
            ? sanitizeRichText(dto.description) || null
            : null,
          statusId,
          priority,
          assigneeId: dto.assigneeId || null,
          reporterId: userId,
          estimateHours: dto.estimateHours ?? null,
          storyPoints: dto.storyPoints ?? null,
          epicId: dto.epicId || null,
          milestoneId: dto.milestoneId || null,
          componentId: dto.componentId || null,
          releaseId: dto.releaseId || null,
          parentIssueId: parentIssueId ?? null,
          customFields: customFields as Prisma.InputJsonValue,
          labels: {
            create: labelIds.map((labelId) => ({ labelId })),
          },
        },
        include: {
          assignee: { select: userSelect },
          reporter: { select: userSelect },
          labels: { include: { label: true } },
        },
      });

      await tx.issueActivity.create({
        data: {
          issueId: created.id,
          actorId: userId,
          action: IssueActivityAction.CREATED,
          metadata: {
            key: created.key,
            type: created.type,
            title: created.title,
          } as Prisma.InputJsonValue,
        },
      });

      return created;
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ISSUE_CREATED,
      resourceType: "issue",
      resourceId: issue.id,
      metadata: {
        projectId,
        key: issue.key,
        type: issue.type,
        title: issue.title,
      },
    });

    return this.toDetail(issue);
  }

  async update(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
    dto: UpdateIssueDto,
  ): Promise<IssueDetail> {
    await this.orgs.requireMembership(userId, organizationId);
    const project = await this.projects.requireProject(
      organizationId,
      projectId,
    );

    const existing = await this.prisma.issue.findFirst({
      where: { id: issueId, projectId, organizationId },
    });

    if (!existing) {
      throw IssueErrors.notFound();
    }

    const settings = normalizeProjectSettings(project.settings);
    const data: Prisma.IssueUpdateInput = {};

    if (dto.title !== undefined) {
      data.title = dto.title.trim();
    }

    if (dto.description !== undefined) {
      data.description = dto.description
        ? sanitizeRichText(dto.description) || null
        : null;
    }

    if (dto.type !== undefined) {
      if (!ISSUE_TYPES.includes(dto.type as IssueType)) {
        throw IssueErrors.invalidType();
      }
      data.type = dto.type;
    }

    if (dto.priority !== undefined) {
      if (!ISSUE_PRIORITIES.includes(dto.priority as IssuePriority)) {
        throw IssueErrors.invalidPriority();
      }
      data.priority = dto.priority;
    }

    if (dto.statusId !== undefined) {
      if (!this.isValidStatus(settings, dto.statusId)) {
        throw IssueErrors.invalidStatus();
      }
      data.statusId = dto.statusId;
    }

    if (dto.assigneeId !== undefined) {
      if (dto.assigneeId) {
        await this.requireOrgMember(organizationId, dto.assigneeId);
        data.assignee = { connect: { id: dto.assigneeId } };
      } else {
        data.assignee = { disconnect: true };
      }
    }

    if (dto.estimateHours !== undefined) {
      data.estimateHours = dto.estimateHours;
    }

    if (dto.storyPoints !== undefined) {
      data.storyPoints = dto.storyPoints;
    }

    await this.validateStructureRefs(projectId, dto);

    if (dto.epicId !== undefined) {
      data.epic = dto.epicId
        ? { connect: { id: dto.epicId } }
        : { disconnect: true };
    }
    if (dto.milestoneId !== undefined) {
      data.milestone = dto.milestoneId
        ? { connect: { id: dto.milestoneId } }
        : { disconnect: true };
    }
    if (dto.componentId !== undefined) {
      data.component = dto.componentId
        ? { connect: { id: dto.componentId } }
        : { disconnect: true };
    }
    if (dto.releaseId !== undefined) {
      data.release = dto.releaseId
        ? { connect: { id: dto.releaseId } }
        : { disconnect: true };
    }

    if (dto.parentIssueId !== undefined) {
      const parentIssueId = await this.resolveParentIssueId(
        projectId,
        issueId,
        dto.parentIssueId,
      );
      if (parentIssueId) {
        data.parent = { connect: { id: parentIssueId } };
      } else {
        data.parent = { disconnect: true };
      }
    }

    if (dto.customFields !== undefined) {
      data.customFields = this.normalizeCustomFieldValues(
        settings.customFields ?? [],
        {
          ...(existing.customFields as Record<string, unknown>),
          ...dto.customFields,
        },
      ) as Prisma.InputJsonValue;
    }

    if (dto.labelIds !== undefined) {
      await this.validateLabelIds(projectId, dto.labelIds);
    }

    const issue = await this.prisma.$transaction(async (tx) => {
      if (dto.labelIds !== undefined) {
        await tx.issueLabelOnIssue.deleteMany({ where: { issueId } });
        if (dto.labelIds.length > 0) {
          await tx.issueLabelOnIssue.createMany({
            data: dto.labelIds.map((labelId) => ({ issueId, labelId })),
          });
        }
      }

      const updated = await tx.issue.update({
        where: { id: issueId },
        data,
        include: {
          assignee: { select: userSelect },
          reporter: { select: userSelect },
          labels: { include: { label: true } },
        },
      });

      await tx.issueActivity.create({
        data: {
          issueId,
          actorId: userId,
          action: IssueActivityAction.UPDATED,
          metadata: {
            fields: Object.keys(dto),
          } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ISSUE_UPDATED,
      resourceType: "issue",
      resourceId: issue.id,
      metadata: {
        projectId,
        key: issue.key,
        fields: Object.keys(dto),
      },
    });

    return this.toDetail(issue);
  }

  async remove(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
  ): Promise<void> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.issue.findFirst({
      where: { id: issueId, projectId, organizationId },
    });

    if (!existing) {
      throw IssueErrors.notFound();
    }

    await this.prisma.issue.delete({ where: { id: issueId } });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ISSUE_DELETED,
      resourceType: "issue",
      resourceId: issueId,
      metadata: {
        projectId,
        key: existing.key,
        title: existing.title,
      },
    });
  }

  async addDependency(
    userId: string,
    organizationId: string,
    projectId: string,
    blockedIssueId: string,
    dto: CreateIssueDependencyDto,
  ): Promise<IssueDependencyView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const blockerIssueId = dto.blockerIssueId.trim();
    if (!blockerIssueId || blockerIssueId === blockedIssueId) {
      throw IssueErrors.dependencyInvalid(
        "An issue cannot block itself",
      );
    }

    const [blocked, blocker] = await Promise.all([
      this.prisma.issue.findFirst({
        where: { id: blockedIssueId, projectId, organizationId },
        select: issueLinkSelect,
      }),
      this.prisma.issue.findFirst({
        where: { id: blockerIssueId, projectId, organizationId },
        select: issueLinkSelect,
      }),
    ]);

    if (!blocked || !blocker) {
      throw IssueErrors.dependencyInvalid(
        "Both issues must belong to this project",
      );
    }

    const reverse = await this.prisma.issueDependency.findUnique({
      where: {
        blockerIssueId_blockedIssueId: {
          blockerIssueId: blockedIssueId,
          blockedIssueId: blockerIssueId,
        },
      },
    });

    if (reverse) {
      throw IssueErrors.dependencyInvalid(
        "A reverse dependency already exists between these issues",
      );
    }

    try {
      const dependency = await this.prisma.$transaction(async (tx) => {
        const created = await tx.issueDependency.create({
          data: {
            projectId,
            blockerIssueId,
            blockedIssueId,
          },
        });

        await tx.issueActivity.create({
          data: {
            issueId: blockedIssueId,
            actorId: userId,
            action: IssueActivityAction.DEPENDENCY_ADDED,
            metadata: {
              dependencyId: created.id,
              blockerIssueId,
              blockerKey: blocker.key,
            } as Prisma.InputJsonValue,
          },
        });

        return created;
      });

      await this.audit.record({
        organizationId,
        actorUserId: userId,
        action: AuditAction.ISSUE_DEPENDENCY_ADDED,
        resourceType: "issue_dependency",
        resourceId: dependency.id,
        metadata: {
          projectId,
          blockerIssueId,
          blockedIssueId,
        },
      });

      return {
        id: dependency.id,
        blocker: this.toLink(blocker),
        blocked: this.toLink(blocked),
        createdAt: dependency.createdAt.toISOString(),
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw IssueErrors.dependencyExists();
      }
      throw error;
    }
  }

  async removeDependency(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
    dependencyId: string,
  ): Promise<void> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const dependency = await this.prisma.issueDependency.findFirst({
      where: {
        id: dependencyId,
        projectId,
        OR: [{ blockedIssueId: issueId }, { blockerIssueId: issueId }],
      },
      include: {
        blocker: { select: issueLinkSelect },
        blocked: { select: issueLinkSelect },
      },
    });

    if (!dependency) {
      throw IssueErrors.dependencyNotFound();
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.issueDependency.delete({ where: { id: dependencyId } });
      await tx.issueActivity.create({
        data: {
          issueId: dependency.blockedIssueId,
          actorId: userId,
          action: IssueActivityAction.DEPENDENCY_REMOVED,
          metadata: {
            dependencyId,
            blockerIssueId: dependency.blockerIssueId,
            blockerKey: dependency.blocker.key,
          } as Prisma.InputJsonValue,
        },
      });
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ISSUE_DEPENDENCY_REMOVED,
      resourceType: "issue_dependency",
      resourceId: dependencyId,
      metadata: {
        projectId,
        blockerIssueId: dependency.blockerIssueId,
        blockedIssueId: dependency.blockedIssueId,
      },
    });
  }

  async listLabels(
    userId: string,
    organizationId: string,
    projectId: string,
  ): Promise<IssueLabelView[]> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const labels = await this.prisma.issueLabel.findMany({
      where: { projectId },
      orderBy: { name: "asc" },
    });

    return labels.map((label) => this.toLabelView(label));
  }

  async createLabel(
    userId: string,
    organizationId: string,
    projectId: string,
    dto: CreateIssueLabelDto,
  ): Promise<IssueLabelView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    try {
      const label = await this.prisma.issueLabel.create({
        data: {
          projectId,
          name: dto.name.trim(),
          color: dto.color?.trim() || "#6b7280",
        },
      });

      await this.audit.record({
        organizationId,
        actorUserId: userId,
        action: AuditAction.ISSUE_LABEL_CREATED,
        resourceType: "issue_label",
        resourceId: label.id,
        metadata: { projectId, name: label.name },
      });

      return this.toLabelView(label);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw IssueErrors.labelNameTaken();
      }
      throw error;
    }
  }

  async updateLabel(
    userId: string,
    organizationId: string,
    projectId: string,
    labelId: string,
    dto: UpdateIssueLabelDto,
  ): Promise<IssueLabelView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.issueLabel.findFirst({
      where: { id: labelId, projectId },
    });

    if (!existing) {
      throw IssueErrors.labelNotFound();
    }

    try {
      const label = await this.prisma.issueLabel.update({
        where: { id: labelId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.color !== undefined ? { color: dto.color.trim() } : {}),
        },
      });

      await this.audit.record({
        organizationId,
        actorUserId: userId,
        action: AuditAction.ISSUE_LABEL_UPDATED,
        resourceType: "issue_label",
        resourceId: label.id,
        metadata: { projectId, name: label.name },
      });

      return this.toLabelView(label);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw IssueErrors.labelNameTaken();
      }
      throw error;
    }
  }

  async deleteLabel(
    userId: string,
    organizationId: string,
    projectId: string,
    labelId: string,
  ): Promise<void> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.issueLabel.findFirst({
      where: { id: labelId, projectId },
    });

    if (!existing) {
      throw IssueErrors.labelNotFound();
    }

    await this.prisma.issueLabel.delete({ where: { id: labelId } });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ISSUE_LABEL_DELETED,
      resourceType: "issue_label",
      resourceId: labelId,
      metadata: { projectId, name: existing.name },
    });
  }

  /** Exposed for unit tests. */
  buildIssueKey(projectKey: string, number: number): string {
    return `${projectKey}-${number}`;
  }

  private async allocateNumber(
    tx: Prisma.TransactionClient,
    projectId: string,
  ): Promise<number> {
    const counter = await tx.projectIssueCounter.upsert({
      where: { projectId },
      create: { projectId, nextNumber: 2 },
      update: { nextNumber: { increment: 1 } },
    });

    return counter.nextNumber - 1;
  }

  private isValidStatus(
    settings: ReturnType<typeof normalizeProjectSettings>,
    statusId: string,
  ): boolean {
    return (
      settings.workflow?.statuses.some((status) => status.id === statusId) ??
      false
    );
  }

  private async requireOrgMember(
    organizationId: string,
    memberUserId: string,
  ): Promise<void> {
    const member = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: memberUserId,
        },
      },
    });

    if (!member) {
      throw IssueErrors.invalidAssignee();
    }
  }

  private async validateLabelIds(
    projectId: string,
    labelIds: string[],
  ): Promise<void> {
    if (labelIds.length === 0) return;

    const count = await this.prisma.issueLabel.count({
      where: { projectId, id: { in: labelIds } },
    });

    if (count !== labelIds.length) {
      throw IssueErrors.invalidLabel();
    }
  }

  private async validateStructureRefs(
    projectId: string,
    dto: {
      epicId?: string | null;
      milestoneId?: string | null;
      componentId?: string | null;
      releaseId?: string | null;
    },
  ): Promise<void> {
    if (dto.epicId) {
      const epic = await this.prisma.projectEpic.findFirst({
        where: { id: dto.epicId, projectId },
      });
      if (!epic) throw IssueErrors.structureRefNotFound("Epic");
    }
    if (dto.milestoneId) {
      const milestone = await this.prisma.projectMilestone.findFirst({
        where: { id: dto.milestoneId, projectId },
      });
      if (!milestone) throw IssueErrors.structureRefNotFound("Milestone");
    }
    if (dto.componentId) {
      const component = await this.prisma.projectComponent.findFirst({
        where: { id: dto.componentId, projectId },
      });
      if (!component) throw IssueErrors.structureRefNotFound("Component");
    }
    if (dto.releaseId) {
      const release = await this.prisma.projectRelease.findFirst({
        where: { id: dto.releaseId, projectId },
      });
      if (!release) throw IssueErrors.structureRefNotFound("Release");
    }
  }

  private async resolveParentIssueId(
    projectId: string,
    issueId: string | null,
    parentIssueId: string | null | undefined,
  ): Promise<string | null | undefined> {
    if (parentIssueId === undefined) {
      return undefined;
    }

    if (parentIssueId === null || parentIssueId.trim() === "") {
      return null;
    }

    const parentId = parentIssueId.trim();
    if (issueId && parentId === issueId) {
      throw IssueErrors.invalidParent("An issue cannot be its own parent");
    }

    const parent = await this.prisma.issue.findFirst({
      where: { id: parentId, projectId },
      select: { id: true, parentIssueId: true },
    });

    if (!parent) {
      throw IssueErrors.invalidParent(
        "Parent issue must belong to this project",
      );
    }

    if (parent.parentIssueId) {
      throw IssueErrors.invalidParent(
        "Subtasks can only nest one level deep",
      );
    }

    if (issueId) {
      const childCount = await this.prisma.issue.count({
        where: { parentIssueId: issueId, projectId },
      });
      if (childCount > 0) {
        throw IssueErrors.invalidParent(
          "An issue with subtasks cannot become a subtask",
        );
      }
    }

    return parentId;
  }

  private normalizeCustomFieldValues(
    definitions: CustomFieldDefinition[],
    values: Record<string, unknown>,
  ): Record<string, unknown> {
    const allowed = new Set(definitions.map((field) => field.key));
    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(values)) {
      if (!allowed.has(key)) {
        throw IssueErrors.invalidCustomFields(
          `Unknown custom field "${key}"`,
        );
      }
      result[key] = value;
    }

    return result;
  }

  private toUser(user: UserSelect | null): IssueUserSummary | null {
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
    };
  }

  private toLabelView(label: IssueLabel): IssueLabelView {
    return {
      id: label.id,
      projectId: label.projectId,
      name: label.name,
      color: label.color,
      createdAt: label.createdAt.toISOString(),
      updatedAt: label.updatedAt.toISOString(),
    };
  }

  private toLink(issue: IssueLinkRow): IssueLinkSummary {
    return {
      id: issue.id,
      key: issue.key,
      title: issue.title,
      statusId: issue.statusId,
      type: issue.type,
    };
  }

  private toSummary(issue: IssueWithRelations): IssueSummary {
    return {
      id: issue.id,
      organizationId: issue.organizationId,
      projectId: issue.projectId,
      number: issue.number,
      key: issue.key,
      type: issue.type,
      title: issue.title,
      statusId: issue.statusId,
      priority: issue.priority,
      assignee: this.toUser(issue.assignee),
      estimateHours: issue.estimateHours,
      storyPoints: issue.storyPoints,
      labels: issue.labels.map((row) => this.toLabelView(row.label)),
      parentIssueId: issue.parentIssueId,
      createdAt: issue.createdAt.toISOString(),
      updatedAt: issue.updatedAt.toISOString(),
    };
  }

  private async toDetail(issue: IssueWithRelations): Promise<IssueDetail> {
    const [parent, subtasks, blockedByRows, blockingRows] = await Promise.all([
      issue.parentIssueId
        ? this.prisma.issue.findFirst({
            where: { id: issue.parentIssueId },
            select: issueLinkSelect,
          })
        : Promise.resolve(null),
      this.prisma.issue.findMany({
        where: { parentIssueId: issue.id },
        select: issueLinkSelect,
        orderBy: { number: "asc" },
      }),
      this.prisma.issueDependency.findMany({
        where: { blockedIssueId: issue.id },
        include: {
          blocker: { select: issueLinkSelect },
          blocked: { select: issueLinkSelect },
        },
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.issueDependency.findMany({
        where: { blockerIssueId: issue.id },
        include: {
          blocker: { select: issueLinkSelect },
          blocked: { select: issueLinkSelect },
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return {
      ...this.toSummary(issue),
      description: issue.description,
      reporter: this.toUser(issue.reporter ?? null),
      epicId: issue.epicId,
      milestoneId: issue.milestoneId,
      componentId: issue.componentId,
      releaseId: issue.releaseId,
      customFields: (issue.customFields ?? {}) as Record<string, unknown>,
      parent: parent ? this.toLink(parent) : null,
      subtasks: subtasks.map((row) => this.toLink(row)),
      blockedBy: blockedByRows.map((row) => ({
        id: row.id,
        blocker: this.toLink(row.blocker),
        blocked: this.toLink(row.blocked),
        createdAt: row.createdAt.toISOString(),
      })),
      blocking: blockingRows.map((row) => ({
        id: row.id,
        blocker: this.toLink(row.blocker),
        blocked: this.toLink(row.blocked),
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }
}
