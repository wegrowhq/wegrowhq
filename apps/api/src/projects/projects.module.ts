import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { OrgsModule } from "../orgs/orgs.module";
import { RbacModule } from "../rbac/rbac.module";
import { ProjectMembersController } from "./project-members.controller";
import { ProjectMembersService } from "./project-members.service";
import { ProjectStructureController } from "./project-structure.controller";
import { ProjectStructureService } from "./project-structure.service";
import { ProjectsController } from "./projects.controller";
import { ProjectsService } from "./projects.service";

@Module({
  imports: [OrgsModule, AuditModule, RbacModule],
  controllers: [
    ProjectsController,
    ProjectStructureController,
    ProjectMembersController,
  ],
  providers: [ProjectsService, ProjectStructureService, ProjectMembersService],
  exports: [ProjectsService, ProjectStructureService, ProjectMembersService],
})
export class ProjectsModule {}
