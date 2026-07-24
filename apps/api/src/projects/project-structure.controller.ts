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
  CreateComponentDto,
  CreateMilestoneDto,
  CreatePlanningItemDto,
  CreateReleaseDto,
  UpdateComponentDto,
  UpdateMilestoneDto,
  UpdatePlanningItemDto,
  UpdateReleaseDto,
} from "./dto/structure.dto";
import { ProjectStructureService } from "./project-structure.service";

@Controller("orgs/:orgId/projects/:projectId")
@UseGuards(PermissionsGuard)
export class ProjectStructureController {
  constructor(private readonly structure: ProjectStructureService) {}

  @Get("structure")
  @RequirePermissions(Permission.PROJECT_READ)
  getStructure(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
  ) {
    return this.structure.getStructure(user.sub, orgId, projectId);
  }

  @Post("epics")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  createEpic(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Body() dto: CreatePlanningItemDto,
  ) {
    return this.structure.createEpic(user.sub, orgId, projectId, dto);
  }

  @Patch("epics/:epicId")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  updateEpic(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("epicId") epicId: string,
    @Body() dto: UpdatePlanningItemDto,
  ) {
    return this.structure.updateEpic(user.sub, orgId, projectId, epicId, dto);
  }

  @Delete("epics/:epicId")
  @HttpCode(204)
  @RequirePermissions(Permission.PROJECT_UPDATE)
  deleteEpic(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("epicId") epicId: string,
  ) {
    return this.structure.deleteEpic(user.sub, orgId, projectId, epicId);
  }

  @Post("milestones")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  createMilestone(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Body() dto: CreateMilestoneDto,
  ) {
    return this.structure.createMilestone(user.sub, orgId, projectId, dto);
  }

  @Patch("milestones/:milestoneId")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  updateMilestone(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("milestoneId") milestoneId: string,
    @Body() dto: UpdateMilestoneDto,
  ) {
    return this.structure.updateMilestone(
      user.sub,
      orgId,
      projectId,
      milestoneId,
      dto,
    );
  }

  @Delete("milestones/:milestoneId")
  @HttpCode(204)
  @RequirePermissions(Permission.PROJECT_UPDATE)
  deleteMilestone(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("milestoneId") milestoneId: string,
  ) {
    return this.structure.deleteMilestone(
      user.sub,
      orgId,
      projectId,
      milestoneId,
    );
  }

  @Post("releases")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  createRelease(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Body() dto: CreateReleaseDto,
  ) {
    return this.structure.createRelease(user.sub, orgId, projectId, dto);
  }

  @Patch("releases/:releaseId")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  updateRelease(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("releaseId") releaseId: string,
    @Body() dto: UpdateReleaseDto,
  ) {
    return this.structure.updateRelease(
      user.sub,
      orgId,
      projectId,
      releaseId,
      dto,
    );
  }

  @Delete("releases/:releaseId")
  @HttpCode(204)
  @RequirePermissions(Permission.PROJECT_UPDATE)
  deleteRelease(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("releaseId") releaseId: string,
  ) {
    return this.structure.deleteRelease(user.sub, orgId, projectId, releaseId);
  }

  @Post("components")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  createComponent(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Body() dto: CreateComponentDto,
  ) {
    return this.structure.createComponent(user.sub, orgId, projectId, dto);
  }

  @Patch("components/:componentId")
  @RequirePermissions(Permission.PROJECT_UPDATE)
  updateComponent(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("componentId") componentId: string,
    @Body() dto: UpdateComponentDto,
  ) {
    return this.structure.updateComponent(
      user.sub,
      orgId,
      projectId,
      componentId,
      dto,
    );
  }

  @Delete("components/:componentId")
  @HttpCode(204)
  @RequirePermissions(Permission.PROJECT_UPDATE)
  deleteComponent(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("componentId") componentId: string,
  ) {
    return this.structure.deleteComponent(
      user.sub,
      orgId,
      projectId,
      componentId,
    );
  }
}
