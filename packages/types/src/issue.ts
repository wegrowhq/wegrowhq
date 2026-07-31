export type IssueType =
  | "TASK"
  | "BUG"
  | "STORY"
  | "IMPROVEMENT"
  | "RESEARCH"
  | "EPIC";

export type IssuePriority =
  | "LOWEST"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "HIGHEST";

export const ISSUE_TYPES: readonly IssueType[] = [
  "TASK",
  "BUG",
  "STORY",
  "IMPROVEMENT",
  "RESEARCH",
  "EPIC",
] as const;

export const ISSUE_PRIORITIES: readonly IssuePriority[] = [
  "LOWEST",
  "LOW",
  "MEDIUM",
  "HIGH",
  "HIGHEST",
] as const;

export interface IssueLabelView {
  id: string;
  projectId: string;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface IssueUserSummary {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface IssueSummary {
  id: string;
  organizationId: string;
  projectId: string;
  number: number;
  key: string;
  type: IssueType;
  title: string;
  statusId: string;
  priority: IssuePriority;
  assignee: IssueUserSummary | null;
  estimateHours: number | null;
  storyPoints: number | null;
  labels: IssueLabelView[];
  parentIssueId: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface IssueLinkSummary {
  id: string;
  key: string;
  title: string;
  statusId: string;
  type: IssueType;
}

export interface IssueDependencyView {
  id: string;
  blocker: IssueLinkSummary;
  blocked: IssueLinkSummary;
  createdAt: string;
}

export interface IssueDetail extends IssueSummary {
  description: string | null;
  reporter: IssueUserSummary | null;
  epicId: string | null;
  milestoneId: string | null;
  componentId: string | null;
  releaseId: string | null;
  customFields: Record<string, unknown>;
  parent: IssueLinkSummary | null;
  subtasks: IssueLinkSummary[];
  /** Issues that block this one. */
  blockedBy: IssueDependencyView[];
  /** Issues this one blocks. */
  blocking: IssueDependencyView[];
}

export interface CreateIssueRequest {
  title: string;
  type?: IssueType;
  description?: string;
  statusId?: string;
  priority?: IssuePriority;
  assigneeId?: string | null;
  estimateHours?: number | null;
  storyPoints?: number | null;
  epicId?: string | null;
  milestoneId?: string | null;
  componentId?: string | null;
  releaseId?: string | null;
  parentIssueId?: string | null;
  labelIds?: string[];
  customFields?: Record<string, unknown>;
}

export interface UpdateIssueRequest {
  title?: string;
  type?: IssueType;
  description?: string | null;
  statusId?: string;
  priority?: IssuePriority;
  assigneeId?: string | null;
  estimateHours?: number | null;
  storyPoints?: number | null;
  epicId?: string | null;
  milestoneId?: string | null;
  componentId?: string | null;
  releaseId?: string | null;
  parentIssueId?: string | null;
  labelIds?: string[];
  customFields?: Record<string, unknown>;
}

export interface ListIssuesQuery {
  q?: string;
  statusId?: string;
  type?: IssueType;
  priority?: IssuePriority;
  assigneeId?: string;
  labelId?: string;
  /** When true, only top-level issues (no parent). */
  rootOnly?: boolean;
  parentIssueId?: string;
}

export interface CreateIssueDependencyRequest {
  /** Issue that must be done first. */
  blockerIssueId: string;
}

export interface CreateIssueLabelRequest {
  name: string;
  color?: string;
}

export interface UpdateIssueLabelRequest {
  name?: string;
  color?: string;
}

export interface IssueCommentView {
  id: string;
  issueId: string;
  body: string;
  mentionedUserIds: string[];
  author: IssueUserSummary;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIssueCommentRequest {
  body: string;
  mentionedUserIds?: string[];
}

export interface UpdateIssueCommentRequest {
  body: string;
  mentionedUserIds?: string[];
}

/** Stable activity action codes for the issue feed. */
export const IssueActivityAction = {
  CREATED: "issue.created",
  UPDATED: "issue.updated",
  COMMENT_CREATED: "issue.comment.created",
  COMMENT_UPDATED: "issue.comment.updated",
  COMMENT_DELETED: "issue.comment.deleted",
  DEPENDENCY_ADDED: "issue.dependency.added",
  DEPENDENCY_REMOVED: "issue.dependency.removed",
} as const;

export type IssueActivityAction =
  (typeof IssueActivityAction)[keyof typeof IssueActivityAction];

export interface IssueActivityView {
  id: string;
  issueId: string;
  action: string;
  actor: IssueUserSummary | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}
