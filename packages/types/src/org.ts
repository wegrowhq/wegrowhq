import type { Role } from "./auth";

export interface OrganizationSettings {
  /** Reserved for branding, security defaults, billing placeholders. */
  [key: string]: unknown;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  role: Role;
  createdAt: string;
}

export interface OrganizationDetail extends OrganizationSummary {
  settings: OrganizationSettings;
  workspaces: WorkspaceSummary[];
  memberCount: number;
}

export interface OrganizationMemberView {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: Role;
  createdAt: string;
}

export interface CreateOrganizationRequest {
  name: string;
  slug?: string;
}

export interface UpdateOrganizationRequest {
  name?: string;
  slug?: string;
  logoUrl?: string | null;
  settings?: OrganizationSettings;
}

export type OrganizationInviteStatus =
  | "pending"
  | "accepted"
  | "revoked"
  | "expired";

export interface OrganizationInviteView {
  id: string;
  organizationId: string;
  email: string;
  role: Role;
  status: OrganizationInviteStatus;
  invitedById: string | null;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface OrganizationInvitePreview {
  organizationName: string;
  organizationSlug: string;
  email: string;
  role: Role;
  expiresAt: string;
  status: OrganizationInviteStatus;
}

export interface CreateOrganizationInviteRequest {
  email: string;
  role?: Exclude<Role, "OWNER">;
}

export interface AcceptOrganizationInviteRequest {
  token: string;
}

export interface CreateOrganizationInviteResponse {
  invite: OrganizationInviteView;
  /** Present in development when EMAIL_PROVIDER=console. */
  inviteToken?: string;
}

export type OrganizationApiKeyStatus = "active" | "revoked" | "expired";

export interface OrganizationApiKeyView {
  id: string;
  organizationId: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  status: OrganizationApiKeyStatus;
  createdById: string | null;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface CreateOrganizationApiKeyRequest {
  name: string;
  /** Defaults to read/write project+issue scopes (no member/admin management). */
  scopes?: string[];
  /** ISO date; omit for non-expiring keys. */
  expiresAt?: string | null;
}

export interface CreateOrganizationApiKeyResponse {
  apiKey: OrganizationApiKeyView;
  /** Full secret — shown only once. */
  secret: string;
}
