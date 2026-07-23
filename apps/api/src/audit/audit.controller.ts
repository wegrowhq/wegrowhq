import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import { Permission } from "@wegrowhq/types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "../auth/strategies/jwt.strategy";
import { RequirePermissions } from "../rbac/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../rbac/guards/permissions.guard";
import { AuditService } from "./audit.service";

@Controller("orgs/:orgId/audit-events")
@UseGuards(PermissionsGuard)
@RequirePermissions(Permission.ORG_AUDIT_READ)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Query("limit") limit?: string,
    @Query("cursor") cursor?: string,
  ) {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : undefined;
    return this.audit.listForOrg(user.sub, orgId, {
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
      cursor: cursor?.trim() || undefined,
    });
  }
}
