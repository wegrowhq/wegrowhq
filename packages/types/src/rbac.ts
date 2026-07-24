import type { Role } from "./auth";

/** Fine-grained permissions — org-scoped enforcement lands in Phase 2. */
export const Permission = {
  ORG_READ: "org:read",
  ORG_UPDATE: "org:update",
  ORG_DELETE: "org:delete",
  ORG_MEMBER_INVITE: "org:member:invite",
  ORG_MEMBER_REMOVE: "org:member:remove",
  ORG_MEMBER_ROLE: "org:member:role",
  ORG_API_KEY_MANAGE: "org:api_key:manage",
  ORG_AUDIT_READ: "org:audit:read",
  PROJECT_CREATE: "project:create",
  PROJECT_READ: "project:read",
  PROJECT_UPDATE: "project:update",
  PROJECT_DELETE: "project:delete",
  ISSUE_CREATE: "issue:create",
  ISSUE_READ: "issue:read",
  ISSUE_UPDATE: "issue:update",
  ISSUE_DELETE: "issue:delete",
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

/** All known permissions — useful for custom org roles in Phase 2. */
export const ALL_PERMISSIONS: readonly Permission[] = Object.values(Permission);

/** Default scopes for newly created org API keys. */
export const DEFAULT_API_KEY_SCOPES: readonly Permission[] = [
  Permission.ORG_READ,
  Permission.PROJECT_CREATE,
  Permission.PROJECT_READ,
  Permission.PROJECT_UPDATE,
  Permission.PROJECT_DELETE,
  Permission.ISSUE_CREATE,
  Permission.ISSUE_READ,
  Permission.ISSUE_UPDATE,
  Permission.ISSUE_DELETE,
];

/** Default permissions bundled with each built-in org role. */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  OWNER: ALL_PERMISSIONS,
  ADMIN: [
    Permission.ORG_READ,
    Permission.ORG_UPDATE,
    Permission.ORG_MEMBER_INVITE,
    Permission.ORG_MEMBER_REMOVE,
    Permission.ORG_MEMBER_ROLE,
    Permission.ORG_API_KEY_MANAGE,
    Permission.ORG_AUDIT_READ,
    Permission.PROJECT_CREATE,
    Permission.PROJECT_READ,
    Permission.PROJECT_UPDATE,
    Permission.PROJECT_DELETE,
    Permission.ISSUE_CREATE,
    Permission.ISSUE_READ,
    Permission.ISSUE_UPDATE,
    Permission.ISSUE_DELETE,
  ],
  PROJECT_MANAGER: [
    Permission.ORG_READ,
    Permission.PROJECT_CREATE,
    Permission.PROJECT_READ,
    Permission.PROJECT_UPDATE,
    Permission.PROJECT_DELETE,
    Permission.ISSUE_CREATE,
    Permission.ISSUE_READ,
    Permission.ISSUE_UPDATE,
    Permission.ISSUE_DELETE,
  ],
  DEVELOPER: [
    Permission.ORG_READ,
    Permission.PROJECT_READ,
    Permission.ISSUE_CREATE,
    Permission.ISSUE_READ,
    Permission.ISSUE_UPDATE,
  ],
  QA_ENGINEER: [
    Permission.ORG_READ,
    Permission.PROJECT_READ,
    Permission.ISSUE_CREATE,
    Permission.ISSUE_READ,
    Permission.ISSUE_UPDATE,
  ],
  VIEWER: [
    Permission.ORG_READ,
    Permission.PROJECT_READ,
    Permission.ISSUE_READ,
  ],
};

/** Resolved membership context — populated from org membership in Phase 2. */
export interface OrgPermissionContext {
  orgId: string;
  userId: string;
  role: Role;
  /** Project membership role when acting inside a project. */
  projectRole?: Role;
  /** Custom grants (org custom roles + project permission overrides). */
  customPermissions?: readonly Permission[];
}

/** Permissions that project membership may elevate. */
export const PROJECT_SCOPED_PERMISSIONS: readonly Permission[] = [
  Permission.PROJECT_READ,
  Permission.PROJECT_UPDATE,
  Permission.PROJECT_DELETE,
  Permission.ISSUE_CREATE,
  Permission.ISSUE_READ,
  Permission.ISSUE_UPDATE,
  Permission.ISSUE_DELETE,
];

