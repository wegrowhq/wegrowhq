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
  CreateIssueLabelDto,
  UpdateIssueLabelDto,
} from "./dto/issue.dto";
import { IssuesService } from "./issues.service";

@Controller("orgs/:orgId/projects/:projectId/labels")
@UseGuards(PermissionsGuard)
export class IssueLabelsController {
  constructor(private readonly issues: IssuesService) {}

  @Get()
  @RequirePermissions(Permission.ISSUE_READ)
  list(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
  ) {
    return this.issues.listLabels(user.sub, orgId, projectId);
  }

  @Post()
  @RequirePermissions(Permission.PROJECT_UPDATE)
  create(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Body() dto: CreateIssueLabelDto,
  ) {
    return this.issues.createLabel(user.sub, orgId, projectId, dto);
  }

  @Patch(":labelId")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  update(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("labelId") labelId: string,
    @Body() dto: UpdateIssueLabelDto,
  ) {
    return this.issues.updateLabel(user.sub, orgId, projectId, labelId, dto);
  }

  @Delete(":labelId")
  @HttpCode(204)
  @RequirePermissions(Permission.PROJECT_UPDATE)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("labelId") labelId: string,
  ) {
    return this.issues.deleteLabel(user.sub, orgId, projectId, labelId);
  }
}
