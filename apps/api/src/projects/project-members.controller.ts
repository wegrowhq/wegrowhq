import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
import {
  AddProjectMemberDto,
  UpdateProjectMemberDto,
} from "./dto/member.dto";
import { ProjectMembersService } from "./project-members.service";

@Controller("orgs/:orgId/projects/:projectId")
@UseGuards(PermissionsGuard)
export class ProjectMembersController {
  constructor(private readonly members: ProjectMembersService) {}

  @Get("members")
  @RequirePermissions(Permission.PROJECT_READ)
  list(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
  ) {
    return this.members.list(user.sub, orgId, projectId);
  }

  @Post("members")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  add(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Body() dto: AddProjectMemberDto,
  ) {
    return this.members.add(user.sub, orgId, projectId, dto);
  }

  @Patch("members/:memberId")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  update(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("memberId") memberId: string,
    @Body() dto: UpdateProjectMemberDto,
  ) {
    return this.members.update(user.sub, orgId, projectId, memberId, dto);
  }

  @Delete("members/:memberId")
  @HttpCode(204)
  @RequirePermissions(Permission.PROJECT_UPDATE)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("memberId") memberId: string,
  ) {
    return this.members.remove(user.sub, orgId, projectId, memberId);
  }
}
