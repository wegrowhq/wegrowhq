/** Stable audit action codes — clients and filters should branch on these. */
export const AuditAction = {
  ORG_CREATED: "org.created",
  ORG_UPDATED: "org.updated",
  ORG_INVITE_CREATED: "org.invite.created",
  ORG_INVITE_ACCEPTED: "org.invite.accepted",
  ORG_INVITE_REVOKED: "org.invite.revoked",
  ORG_API_KEY_CREATED: "org.api_key.created",
  ORG_API_KEY_REVOKED: "org.api_key.revoked",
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
