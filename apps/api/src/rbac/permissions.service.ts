import { Injectable } from "@nestjs/common";
import {
  ALL_PERMISSIONS,
  ROLE_PERMISSIONS,
  type OrgPermissionContext,
  type Permission,
  type Role,
} from "@wegrowhq/types";

@Injectable()
export class PermissionsService {
  /** Permissions granted to a built-in org role. */
  getPermissionsForRole(role: Role): readonly Permission[] {
    return ROLE_PERMISSIONS[role];
  }

  /** Effective permissions for a member (role defaults + optional custom grants). */
  getEffectivePermissions(context: OrgPermissionContext): readonly Permission[] {
    const base = this.getPermissionsForRole(context.role);
    if (!context.customPermissions?.length) {
      return base;
    }

    return [...new Set([...base, ...context.customPermissions])];
  }

  roleHasPermission(role: Role, permission: Permission): boolean {
    return this.getPermissionsForRole(role).includes(permission);
  }

  contextHasPermission(
    context: OrgPermissionContext,
    permission: Permission,
  ): boolean {
    return this.getEffectivePermissions(context).includes(permission);
  }

  contextHasAllPermissions(
    context: OrgPermissionContext,
    permissions: readonly Permission[],
  ): boolean {
    const effective = new Set(this.getEffectivePermissions(context));
    return permissions.every((permission) => effective.has(permission));
  }

  /** Validates a custom permission list (Phase 2 custom roles). */
  isValidPermissionList(permissions: readonly string[]): permissions is Permission[] {
    const allowed = new Set<string>(ALL_PERMISSIONS);
    return permissions.every((permission) => allowed.has(permission));
  }
}
