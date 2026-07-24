import { Injectable } from "@nestjs/common";
import {
  ALL_PERMISSIONS,
  PROJECT_SCOPED_PERMISSIONS,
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

  /** Effective permissions for a member (org role + project role + overrides). */
  getEffectivePermissions(context: OrgPermissionContext): readonly Permission[] {
    const granted = new Set<Permission>(this.getPermissionsForRole(context.role));

    if (context.projectRole) {
      for (const permission of this.getPermissionsForRole(context.projectRole)) {
        if (PROJECT_SCOPED_PERMISSIONS.includes(permission)) {
          granted.add(permission);
        }
      }
    }

    if (context.customPermissions?.length) {
      for (const permission of context.customPermissions) {
        granted.add(permission);
      }
    }

    return [...granted];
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
