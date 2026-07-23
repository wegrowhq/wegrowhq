import { Global, Module } from "@nestjs/common";
import { PermissionsGuard } from "./guards/permissions.guard";
import { ORG_PERMISSION_RESOLVER } from "./org-permission-resolver.interface";
import { PermissionsService } from "./permissions.service";
import { PrismaOrgPermissionResolver } from "./prisma-org-permission.resolver";

@Global()
@Module({
  providers: [
    PermissionsService,
    PermissionsGuard,
    PrismaOrgPermissionResolver,
    {
      provide: ORG_PERMISSION_RESOLVER,
      useExisting: PrismaOrgPermissionResolver,
    },
  ],
  exports: [
    PermissionsService,
    PermissionsGuard,
    ORG_PERMISSION_RESOLVER,
  ],
})
export class RbacModule {}
