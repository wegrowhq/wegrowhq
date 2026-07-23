import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Permission } from "@wegrowhq/types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "../auth/strategies/jwt.strategy";
import { RequirePermissions } from "../rbac/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../rbac/guards/permissions.guard";
import { CreateOrganizationInviteDto } from "./dto/invite.dto";
import { CreateOrganizationDto, UpdateOrganizationDto } from "./dto/org.dto";
import { OrgsService } from "./orgs.service";

@Controller("orgs")
export class OrgsController {
  constructor(private readonly orgs: OrgsService) {}

  @Post()
  create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateOrganizationDto,
  ) {
    return this.orgs.create(user.sub, dto);
  }

  @Get()
  list(@CurrentUser() user: JwtPayload) {
    return this.orgs.listForUser(user.sub);
  }

  @Get(":orgId")
  get(@CurrentUser() user: JwtPayload, @Param("orgId") orgId: string) {
    return this.orgs.getForUser(user.sub, orgId);
  }

  @Patch(":orgId")
  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ORG_UPDATE)
  update(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.orgs.update(user.sub, orgId, dto);
  }

  @Get(":orgId/members")
  listMembers(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
  ) {
    return this.orgs.listMembers(user.sub, orgId);
  }

  @Post(":orgId/invites")
  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ORG_MEMBER_INVITE)
  createInvite(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Body() dto: CreateOrganizationInviteDto,
  ) {
    return this.orgs.createInvite(user.sub, orgId, dto);
  }

  @Get(":orgId/invites")
  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ORG_MEMBER_INVITE)
  listInvites(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
  ) {
    return this.orgs.listInvites(user.sub, orgId);
  }

  @Delete(":orgId/invites/:inviteId")
  @UseGuards(PermissionsGuard)
  @RequirePermissions(Permission.ORG_MEMBER_INVITE)
  revokeInvite(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("inviteId") inviteId: string,
  ) {
    return this.orgs.revokeInvite(user.sub, orgId, inviteId);
  }
}
