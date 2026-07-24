/** Stable audit action codes — clients and filters should branch on these. */
export const AuditAction = {
  ORG_CREATED: "org.created",
  ORG_UPDATED: "org.updated",
  ORG_INVITE_CREATED: "org.invite.created",
  ORG_INVITE_ACCEPTED: "org.invite.accepted",
  ORG_INVITE_REVOKED: "org.invite.revoked",
  ORG_API_KEY_CREATED: "org.api_key.created",
  ORG_API_KEY_REVOKED: "org.api_key.revoked",
  PROJECT_CREATED: "project.created",
  PROJECT_UPDATED: "project.updated",
  PROJECT_EPIC_CREATED: "project.epic.created",
  PROJECT_EPIC_UPDATED: "project.epic.updated",
  PROJECT_EPIC_DELETED: "project.epic.deleted",
  PROJECT_MILESTONE_CREATED: "project.milestone.created",
  PROJECT_MILESTONE_UPDATED: "project.milestone.updated",
  PROJECT_MILESTONE_DELETED: "project.milestone.deleted",
  PROJECT_RELEASE_CREATED: "project.release.created",
  PROJECT_RELEASE_UPDATED: "project.release.updated",
  PROJECT_RELEASE_DELETED: "project.release.deleted",
  PROJECT_COMPONENT_CREATED: "project.component.created",
  PROJECT_COMPONENT_UPDATED: "project.component.updated",
  PROJECT_COMPONENT_DELETED: "project.component.deleted",
  PROJECT_MEMBER_ADDED: "project.member.added",
  PROJECT_MEMBER_UPDATED: "project.member.updated",
  PROJECT_MEMBER_REMOVED: "project.member.removed",
  PROJECT_TEMPLATE_APPLIED: "project.template.applied",
  PROJECT_SETTINGS_UPDATED: "project.settings.updated",
} as const;

export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export interface AuditEventView {
  id: string;
  organizationId: string | null;
  action: string;
  actorUserId: string | null;
  actorDisplayName: string | null;
  actorEmail: string | null;
  actorApiKeyId: string | null;
  resourceType: string | null;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ListAuditEventsResponse {
  events: AuditEventView[];
  /** Pass as `cursor` to fetch the next page (older events). */
  nextCursor: string | null;
}
