import { Injectable } from "@nestjs/common";
import type { ProjectMember } from "@wegrowhq/db";
import { Prisma } from "@wegrowhq/db";
import {
  AuditAction,
  type ProjectMemberRole,
  type ProjectMemberView,
} from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { PermissionsService } from "../rbac/permissions.service";
import type {
  AddProjectMemberDto,
  UpdateProjectMemberDto,
} from "./dto/member.dto";
import { ProjectErrors } from "./project.errors";
import { ProjectsService } from "./projects.service";

type MemberWithUser = ProjectMember & {
  user: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
  };
};

@Injectable()
export class ProjectMembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgs: OrgsService,
    private readonly projects: ProjectsService,
    private readonly permissions: PermissionsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    userId: string,
    organizationId: string,
    projectId: string,
  ): Promise<ProjectMemberView[]> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const members = await this.prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return members.map((member) => this.toView(member));
  }

  async add(
    actorUserId: string,
    organizationId: string,
    projectId: string,
    dto: AddProjectMemberDto,
  ): Promise<ProjectMemberView> {
    await this.orgs.requireMembership(actorUserId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const orgMember = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: dto.userId,
        },
      },
    });
    if (!orgMember) {
      throw ProjectErrors.memberNotOrgMember();
    }

    const role = (dto.role ?? "DEVELOPER") as ProjectMemberRole;
    const overrides = this.resolveOverrides(dto.permissionOverrides);

    try {
      const member = await this.prisma.projectMember.create({
        data: {
          projectId,
          userId: dto.userId,
          role,
          permissionOverrides: overrides,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              avatarUrl: true,
            },
          },
        },
      });

      await this.audit.record({
        organizationId,
        actorUserId,
        action: AuditAction.PROJECT_MEMBER_ADDED,
        resourceType: "project_member",
        resourceId: member.id,
        metadata: {
          projectId,
          userId: member.userId,
          role: member.role,
          permissionOverrides: member.permissionOverrides,
        },
      });

      return this.toView(member);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw ProjectErrors.memberAlreadyExists();
      }
      throw error;
    }
  }

  async update(
    actorUserId: string,
    organizationId: string,
    projectId: string,
    memberId: string,
    dto: UpdateProjectMemberDto,
  ): Promise<ProjectMemberView> {
    await this.orgs.requireMembership(actorUserId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectMember.findFirst({
      where: { id: memberId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.memberNotFound();
    }

    const member = await this.prisma.projectMember.update({
      where: { id: memberId },
      data: {
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.permissionOverrides !== undefined
          ? { permissionOverrides: this.resolveOverrides(dto.permissionOverrides) }
          : {}),
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            avatarUrl: true,
          },
        },
      },
    });

    await this.audit.record({
      organizationId,
      actorUserId,
      action: AuditAction.PROJECT_MEMBER_UPDATED,
      resourceType: "project_member",
      resourceId: member.id,
      metadata: {
        projectId,
        userId: member.userId,
        role: member.role,
        fields: Object.keys(dto),
      },
    });

    return this.toView(member);
  }

  async remove(
    actorUserId: string,
    organizationId: string,
    projectId: string,
    memberId: string,
  ): Promise<void> {
    await this.orgs.requireMembership(actorUserId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectMember.findFirst({
      where: { id: memberId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.memberNotFound();
    }

    await this.prisma.projectMember.delete({ where: { id: memberId } });

    await this.audit.record({
      organizationId,
      actorUserId,
      action: AuditAction.PROJECT_MEMBER_REMOVED,
      resourceType: "project_member",
      resourceId: memberId,
      metadata: {
        projectId,
        userId: existing.userId,
        role: existing.role,
      },
    });
  }

  private resolveOverrides(overrides?: string[]): string[] {
    if (!overrides?.length) {
      return [];
    }
    if (!this.permissions.isValidPermissionList(overrides)) {
      throw ProjectErrors.invalidPermissionOverrides();
    }
    return overrides;
  }

  private toView(member: MemberWithUser): ProjectMemberView {
    return {
      id: member.id,
      projectId: member.projectId,
      userId: member.user.id,
      email: member.user.email,
      displayName: member.user.displayName,
      avatarUrl: member.user.avatarUrl,
      role: member.role as ProjectMemberRole,
      permissionOverrides: member.permissionOverrides,
      createdAt: member.createdAt.toISOString(),
    };
  }
}
