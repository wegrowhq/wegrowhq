import type { OrgPermissionContext } from "@wegrowhq/types";

/** Phase 2: resolve a user's role (and custom grants) within an organization. */
export interface OrgPermissionResolver {
  resolve(
    userId: string,
    orgId: string,
  ): Promise<OrgPermissionContext | null>;
}

export const ORG_PERMISSION_RESOLVER = Symbol("ORG_PERMISSION_RESOLVER");
