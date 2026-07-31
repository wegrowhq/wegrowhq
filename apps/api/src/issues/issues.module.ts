import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { OrgsModule } from "../orgs/orgs.module";
import { ProjectsModule } from "../projects/projects.module";
import { RbacModule } from "../rbac/rbac.module";
import { IssueLabelsController } from "./issue-labels.controller";
import { IssueCommentsController } from "./issue-comments.controller";
import { IssueCommentsService } from "./issue-comments.service";
import { IssuesController } from "./issues.controller";
import { IssuesService } from "./issues.service";

@Module({
  imports: [OrgsModule, AuditModule, RbacModule, ProjectsModule],
  controllers: [
    IssuesController,
    IssueLabelsController,
    IssueCommentsController,
  ],
  providers: [IssuesService, IssueCommentsService],
  exports: [IssuesService, IssueCommentsService],
})
export class IssuesModule {}
