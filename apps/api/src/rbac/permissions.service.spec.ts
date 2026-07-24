import { Permission, ROLE_PERMISSIONS } from "@wegrowhq/types";
import { PermissionsService } from "./permissions.service";

describe("PermissionsService", () => {
  const service = new PermissionsService();

  it("grants owners every permission", () => {
    expect(service.roleHasPermission("OWNER", Permission.ORG_DELETE)).toBe(true);
    expect(service.roleHasPermission("OWNER", Permission.ISSUE_DELETE)).toBe(
      true,
    );
  });

  it("restricts viewers to read-only permissions", () => {
    expect(service.roleHasPermission("VIEWER", Permission.PROJECT_READ)).toBe(
      true,
    );
    expect(service.roleHasPermission("VIEWER", Permission.PROJECT_CREATE)).toBe(
      false,
    );
  });

  it("merges custom permissions with role defaults", () => {
    const effective = service.getEffectivePermissions({
      orgId: "org_1",
      userId: "user_1",
      role: "VIEWER",
      customPermissions: [Permission.PROJECT_CREATE],
    });

    expect(effective).toContain(Permission.PROJECT_READ);
    expect(effective).toContain(Permission.PROJECT_CREATE);
    expect(effective).not.toContain(Permission.PROJECT_DELETE);
  });

  it("elevates project-scoped permissions via project role", () => {
    const effective = service.getEffectivePermissions({
      orgId: "org_1",
      userId: "user_1",
      role: "VIEWER",
      projectRole: "DEVELOPER",
    });

    expect(effective).toContain(Permission.ISSUE_CREATE);
    expect(effective).toContain(Permission.ISSUE_UPDATE);
    expect(effective).not.toContain(Permission.PROJECT_CREATE);
    expect(effective).not.toContain(Permission.ORG_UPDATE);
  });

  it("validates permission lists against known permissions", () => {
    expect(
      service.isValidPermissionList([
        Permission.ORG_READ,
        Permission.ISSUE_READ,
      ]),
    ).toBe(true);
    expect(service.isValidPermissionList(["org:read", "unknown:perm"])).toBe(
      false,
    );
  });

  it("maps every role to a non-empty permission set", () => {
    for (const role of Object.keys(ROLE_PERMISSIONS) as Array<
      keyof typeof ROLE_PERMISSIONS
    >) {
      expect(service.getPermissionsForRole(role).length).toBeGreaterThan(0);
    }
  });
});
