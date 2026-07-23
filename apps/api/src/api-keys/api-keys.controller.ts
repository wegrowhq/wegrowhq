import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Permission } from "@wegrowhq/types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "../auth/strategies/jwt.strategy";
import { RequirePermissions } from "../rbac/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../rbac/guards/permissions.guard";
import { ApiKeysService } from "./api-keys.service";
import { CreateOrganizationApiKeyDto } from "./dto/api-key.dto";

@Controller("orgs/:orgId/api-keys")
@UseGuards(PermissionsGuard)
@RequirePermissions(Permission.ORG_API_KEY_MANAGE)
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  @Post()
  create(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Body() dto: CreateOrganizationApiKeyDto,
  ) {
    return this.apiKeys.create(user.sub, orgId, dto);
  }

  @Get()
  list(@CurrentUser() user: JwtPayload, @Param("orgId") orgId: string) {
    return this.apiKeys.list(user.sub, orgId);
  }

  @Delete(":apiKeyId")
  revoke(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("apiKeyId") apiKeyId: string,
  ) {
    return this.apiKeys.revoke(user.sub, orgId, apiKeyId);
  }
}
