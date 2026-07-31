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
  CreateIssueCommentDto,
  UpdateIssueCommentDto,
} from "./dto/comment.dto";
import { IssueCommentsService } from "./issue-comments.service";

@Controller("orgs/:orgId/projects/:projectId/issues/:issueId")
@UseGuards(PermissionsGuard)
export class IssueCommentsController {
  constructor(private readonly comments: IssueCommentsService) {}

  @Get("comments")
  @RequirePermissions(Permission.ISSUE_READ)
  listComments(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
  ) {
    return this.comments.listComments(user.sub, orgId, projectId, issueId);
  }

  @Post("comments")
  @RequirePermissions(Permission.ISSUE_UPDATE)
  createComment(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
    @Body() dto: CreateIssueCommentDto,
  ) {
    return this.comments.createComment(
      user.sub,
      orgId,
      projectId,
      issueId,
      dto,
    );
  }

  @Patch("comments/:commentId")
  @RequirePermissions(Permission.ISSUE_UPDATE)
  updateComment(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
    @Param("commentId") commentId: string,
    @Body() dto: UpdateIssueCommentDto,
  ) {
    return this.comments.updateComment(
      user.sub,
      orgId,
      projectId,
      issueId,
      commentId,
      dto,
    );
  }

  @Delete("comments/:commentId")
  @HttpCode(204)
  @RequirePermissions(Permission.ISSUE_UPDATE)
  deleteComment(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
    @Param("commentId") commentId: string,
  ) {
    return this.comments.deleteComment(
      user.sub,
      orgId,
      projectId,
      issueId,
      commentId,
    );
  }

  @Get("activity")
  @RequirePermissions(Permission.ISSUE_READ)
  listActivity(
    @CurrentUser() user: JwtPayload,
    @Param("orgId") orgId: string,
    @Param("projectId") projectId: string,
    @Param("issueId") issueId: string,
  ) {
    return this.comments.listActivity(user.sub, orgId, projectId, issueId);
  }
}
