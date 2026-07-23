import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Permission } from "@wegrowhq/types";
import type { JwtPayload } from "../../auth/strategies/jwt.strategy";
import { PERMISSIONS_KEY } from "../decorators/require-permissions.decorator";
import { ORG_ID_HEADER } from "../decorators/org-id.decorator";
import {
  ORG_PERMISSION_RESOLVER,
  type OrgPermissionResolver,
} from "../org-permission-resolver.interface";
import { PermissionsService } from "../permissions.service";
import { RbacErrors } from "../rbac.errors";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionsService,
    @Inject(ORG_PERMISSION_RESOLVER)
    private readonly orgResolver: OrgPermissionResolver,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      user?: JwtPayload;
      headers: Record<string, string | string[] | undefined>;
      params?: Record<string, string | undefined>;
    }>();

    const user = request.user;
    if (!user?.sub) {
      throw RbacErrors.unauthorized();
    }

    const orgHeader = request.headers[ORG_ID_HEADER];
    const headerOrgId =
      typeof orgHeader === "string" && orgHeader.trim().length > 0
        ? orgHeader.trim()
        : undefined;
    const paramOrgId = request.params?.orgId?.trim() || undefined;
    const orgId = headerOrgId ?? paramOrgId ?? user.orgId;

    if (!orgId) {
      throw RbacErrors.orgContextRequired();
    }

    if (user.apiKeyId) {
      if (user.orgId !== orgId) {
        throw RbacErrors.insufficientPermissions();
      }

      const keyPermissions = new Set(user.permissions ?? []);
      if (!required.every((permission) => keyPermissions.has(permission))) {
        throw RbacErrors.insufficientPermissions();
      }

      return true;
    }

    const membership = await this.orgResolver.resolve(user.sub, orgId);
    if (!membership) {
      throw RbacErrors.orgContextRequired();
    }

    if (!this.permissions.contextHasAllPermissions(membership, required)) {
      throw RbacErrors.insufficientPermissions();
    }

    return true;
  }
}
