import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Permission, type ProjectStatus } from "@wegrowhq/types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "../auth/strategies/jwt.strategy";
import { RequirePermissions } from "../rbac/decorators/require-permissions.decorator";
import { PermissionsGuard } from "../rbac/guards/permissions.guard";
import { CreateProjectDto, UpdateProjectDto } from "./dto/project.dto";
import { ProjectsService } from "./projects.service";

@Controller("orgs/:orgId/projects")
@UseGuards(PermissionsGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post()
  @RequirePermissions(Permission.PROJECT_CREATE)
  create(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projects.create(user.sub, orgId, dto);
  }

  @Get()
  @RequirePermissions(Permission.PROJECT_READ)
  list(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Query("workspaceId") workspaceId?: string,
    @Query("status") status?: ProjectStatus,
  ) {
    return this.projects.listForOrg(user.sub, orgId, {
      workspaceId: workspaceId?.trim() || undefined,
      status,
    });
  }

  @Get("templates")
  @RequirePermissions(Permission.PROJECT_READ)
  listTemplates() {
    return this.projects.listTemplates();
  }

  @Get(":projectId")
  @RequirePermissions(Permission.PROJECT_READ)
  get(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
  ) {
    return this.projects.getForOrg(user.sub, orgId, projectId);
  }

  @Patch(":projectId")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  update(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projects.update(user.sub, orgId, projectId, dto);
  }
}
