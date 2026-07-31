import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  Permission,
  type IssuePriority,
  type IssueType,
  type ListIssuesQuery,
} from "@wegrowhq/types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "../auth/strategies/jwt.strategy";
import { RequirePermissions } from "../rbac/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../rbac/guards/permissions.guard";
import {
  CreateIssueDependencyDto,
  CreateIssueDto,
  UpdateIssueDto,
} from "./dto/issue.dto";
import { IssuesService } from "./issues.service";

@Controller("orgs/:orgId/projects/:projectId/issues")
@UseGuards(PermissionsGuard)
export class IssuesController {
  constructor(private readonly issues: IssuesService) {}

  @Get()
  @RequirePermissions(Permission.ISSUE_READ)
  list(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Query("q") q?: string,
    @Query("statusId") statusId?: string,
    @Query("type") type?: IssueType,
    @Query("priority") priority?: IssuePriority,
    @Query("assigneeId") assigneeId?: string,
    @Query("labelId") labelId?: string,
    @Query("rootOnly") rootOnly?: string,
    @Query("parentIssueId") parentIssueId?: string,
  ) {
    const query: ListIssuesQuery = {
      q: q?.trim() || undefined,
      statusId: statusId?.trim() || undefined,
      type,
      priority,
      assigneeId: assigneeId?.trim() || undefined,
      labelId: labelId?.trim() || undefined,
      rootOnly: rootOnly === "true" || rootOnly === "1",
      parentIssueId: parentIssueId?.trim() || undefined,
    };
    return this.issues.list(user.sub, orgId, projectId, query);
  }

  @Post()
  @RequirePermissions(Permission.ISSUE_CREATE)
  create(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Body() dto: CreateIssueDto,
  ) {
    return this.issues.create(user.sub, orgId, projectId, dto);
  }

  @Get(":issueId")
  @RequirePermissions(Permission.ISSUE_READ)
  get(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
  ) {
    return this.issues.get(user.sub, orgId, projectId, issueId);
  }

  @Patch(":issueId")
  @RequirePermissions(Permission.ISSUE_UPDATE)
  update(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
    @Body() dto: UpdateIssueDto,
  ) {
    return this.issues.update(user.sub, orgId, projectId, issueId, dto);
  }

  @Delete(":issueId")
  @HttpCode(204)
  @RequirePermissions(Permission.ISSUE_DELETE)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
  ) {
    return this.issues.remove(user.sub, orgId, projectId, issueId);
  }

  @Post(":issueId/dependencies")
  @RequirePermissions(Permission.ISSUE_UPDATE)
  addDependency(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
    @Body() dto: CreateIssueDependencyDto,
  ) {
    return this.issues.addDependency(
      user.sub,
      orgId,
      projectId,
      issueId,
      dto,
    );
  }

  @Delete(":issueId/dependencies/:dependencyId")
  @HttpCode(204)
  @RequirePermissions(Permission.ISSUE_UPDATE)
  removeDependency(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
    @Param("dependencyId") dependencyId: string,
  ) {
    return this.issues.removeDependency(
      user.sub,
      orgId,
      projectId,
      issueId,
      dependencyId,
    );
  }
}
