import { Injectable } from "@nestjs/common";
import type { OrgPermissionResolver } from "./org-permission-resolver.interface";

/**
 * Placeholder until Phase 2 OrganizationMember lookup exists.
 * Always returns null — routes using @RequirePermissions need a real resolver.
 */
@Injectable()
export class StubOrgPermissionResolver implements OrgPermissionResolver {
  resolve(_userId: string, _orgId: string) {
    return Promise.resolve(null);
  }
}
