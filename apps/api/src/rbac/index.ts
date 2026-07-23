export { PermissionsService } from "./permissions.service";
export { PermissionsGuard } from "./guards/permissions.guard";
export {
  RequirePermissions,
  PERMISSIONS_KEY,
} from "./decorators/require-permissions.decorator";
export { OrgId, ORG_ID_HEADER } from "./decorators/org-id.decorator";
export {
  ORG_PERMISSION_RESOLVER,
  type OrgPermissionResolver,
} from "./org-permission-resolver.interface";
export { PrismaOrgPermissionResolver } from "./prisma-org-permission.resolver";
export { RbacErrors, getRbacErrorBody } from "./rbac.errors";
export { RbacModule } from "./rbac.module";
