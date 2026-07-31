import { Injectable } from "@nestjs/common";
import type { IssueComment } from "@wegrowhq/db";
import { Prisma } from "@wegrowhq/db";
import {
  AuditAction,
  IssueActivityAction,
  type IssueActivityView,
  type IssueCommentView,
  type IssueUserSummary,
} from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { ProjectsService } from "../projects/projects.service";
import type {
  CreateIssueCommentDto,
  UpdateIssueCommentDto,
} from "./dto/comment.dto";
import { IssueErrors } from "./issue.errors";
import { isBlankRichText, sanitizeRichText } from "./rich-text";

type UserSelect = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
};

type CommentWithAuthor = IssueComment & { author: UserSelect };

const userSelect = {
  id: true,
  email: true,
  displayName: true,
  avatarUrl: true,
} as const;

@Injectable()
export class IssueCommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgs: OrgsService,
    private readonly projects: ProjectsService,
    private readonly audit: AuditService,
  ) {}

  async listComments(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
  ): Promise<IssueCommentView[]> {
    await this.requireIssue(userId, organizationId, projectId, issueId);

    const comments = await this.prisma.issueComment.findMany({
      where: { issueId },
      include: { author: { select: userSelect } },
      orderBy: { createdAt: "asc" },
    });

    return comments.map((comment) => this.toCommentView(comment));
  }

  async createComment(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
    dto: CreateIssueCommentDto,
  ): Promise<IssueCommentView> {
    await this.requireIssue(userId, organizationId, projectId, issueId);
    const body = sanitizeRichText(dto.body);
    if (isBlankRichText(body)) {
      throw IssueErrors.invalidCommentBody();
    }
    const mentionedUserIds = await this.resolveMentions(
      organizationId,
      dto.mentionedUserIds ?? [],
    );

    const comment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.issueComment.create({
        data: {
          issueId,
          authorId: userId,
          body,
          mentionedUserIds,
        },
        include: { author: { select: userSelect } },
      });

      await tx.issueActivity.create({
        data: {
          issueId,
          actorId: userId,
          action: IssueActivityAction.COMMENT_CREATED,
          metadata: {
            commentId: created.id,
            preview: stripPreview(body),
            mentionedUserIds,
          } as Prisma.InputJsonValue,
        },
      });

      return created;
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ISSUE_COMMENT_CREATED,
      resourceType: "issue_comment",
      resourceId: comment.id,
      metadata: { projectId, issueId },
    });

    return this.toCommentView(comment);
  }

  async updateComment(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
    commentId: string,
    dto: UpdateIssueCommentDto,
  ): Promise<IssueCommentView> {
    await this.requireIssue(userId, organizationId, projectId, issueId);
    const body = sanitizeRichText(dto.body);
    if (isBlankRichText(body)) {
      throw IssueErrors.invalidCommentBody();
    }
    const mentionedUserIds = await this.resolveMentions(
      organizationId,
      dto.mentionedUserIds ?? [],
    );

    const existing = await this.prisma.issueComment.findFirst({
      where: { id: commentId, issueId },
    });

    if (!existing) {
      throw IssueErrors.commentNotFound();
    }
    if (existing.authorId !== userId) {
      throw IssueErrors.commentForbidden();
    }

    const comment = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.issueComment.update({
        where: { id: commentId },
        data: { body, mentionedUserIds },
        include: { author: { select: userSelect } },
      });

      await tx.issueActivity.create({
        data: {
          issueId,
          actorId: userId,
          action: IssueActivityAction.COMMENT_UPDATED,
          metadata: {
            commentId,
            preview: stripPreview(body),
            mentionedUserIds,
          } as Prisma.InputJsonValue,
        },
      });

      return updated;
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ISSUE_COMMENT_UPDATED,
      resourceType: "issue_comment",
      resourceId: comment.id,
      metadata: { projectId, issueId },
    });

    return this.toCommentView(comment);
  }

  async deleteComment(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
    commentId: string,
  ): Promise<void> {
    await this.requireIssue(userId, organizationId, projectId, issueId);

    const existing = await this.prisma.issueComment.findFirst({
      where: { id: commentId, issueId },
    });

    if (!existing) {
      throw IssueErrors.commentNotFound();
    }
    if (existing.authorId !== userId) {
      throw IssueErrors.commentForbidden();
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.issueComment.delete({ where: { id: commentId } });
      await tx.issueActivity.create({
        data: {
          issueId,
          actorId: userId,
          action: IssueActivityAction.COMMENT_DELETED,
          metadata: { commentId } as Prisma.InputJsonValue,
        },
      });
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ISSUE_COMMENT_DELETED,
      resourceType: "issue_comment",
      resourceId: commentId,
      metadata: { projectId, issueId },
    });
  }

  async listActivity(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
  ): Promise<IssueActivityView[]> {
    await this.requireIssue(userId, organizationId, projectId, issueId);

    const activities = await this.prisma.issueActivity.findMany({
      where: { issueId },
      include: { actor: { select: userSelect } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return activities.map((activity) => ({
      id: activity.id,
      issueId: activity.issueId,
      action: activity.action,
      actor: this.toUser(activity.actor),
      metadata: (activity.metadata ?? {}) as Record<string, unknown>,
      createdAt: activity.createdAt.toISOString(),
    }));
  }

  private async requireIssue(
    userId: string,
    organizationId: string,
    projectId: string,
    issueId: string,
  ) {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const issue = await this.prisma.issue.findFirst({
      where: { id: issueId, projectId, organizationId },
      select: { id: true },
    });

    if (!issue) {
      throw IssueErrors.notFound();
    }
  }

  private async resolveMentions(
    organizationId: string,
    mentionedUserIds: string[],
  ): Promise<string[]> {
    const unique = [...new Set(mentionedUserIds.filter(Boolean))];
    if (unique.length === 0) return [];

    const count = await this.prisma.organizationMember.count({
      where: {
        organizationId,
        userId: { in: unique },
      },
    });

    if (count !== unique.length) {
      throw IssueErrors.invalidMentions();
    }

    return unique;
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

  private toCommentView(comment: CommentWithAuthor): IssueCommentView {
    return {
      id: comment.id,
      issueId: comment.issueId,
      body: comment.body,
      mentionedUserIds: comment.mentionedUserIds ?? [],
      author: {
        id: comment.author.id,
        email: comment.author.email,
        displayName: comment.author.displayName,
        avatarUrl: comment.author.avatarUrl,
      },
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    };
  }
}

function stripPreview(html: string): string {
  return sanitizeRichText(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}
