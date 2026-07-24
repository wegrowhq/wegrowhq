import { Injectable } from "@nestjs/common";
import type {
  ProjectComponent,
  ProjectEpic,
  ProjectMilestone,
  ProjectRelease,
} from "@wegrowhq/db";
import { Prisma } from "@wegrowhq/db";
import {
  AuditAction,
  type ProjectComponentView,
  type ProjectEpicView,
  type ProjectMilestoneView,
  type ProjectReleaseView,
  type ProjectStructureView,
} from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import type {
  CreateComponentDto,
  CreateMilestoneDto,
  CreatePlanningItemDto,
  CreateReleaseDto,
  UpdateComponentDto,
  UpdateMilestoneDto,
  UpdatePlanningItemDto,
  UpdateReleaseDto,
} from "./dto/structure.dto";
import { ProjectErrors } from "./project.errors";
import { ProjectsService } from "./projects.service";

@Injectable()
export class ProjectStructureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgs: OrgsService,
    private readonly projects: ProjectsService,
    private readonly audit: AuditService,
  ) {}

  async getStructure(
    userId: string,
    organizationId: string,
    projectId: string,
  ): Promise<ProjectStructureView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const [epics, milestones, releases, components] = await Promise.all([
      this.prisma.projectEpic.findMany({
        where: { projectId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      this.prisma.projectMilestone.findMany({
        where: { projectId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      this.prisma.projectRelease.findMany({
        where: { projectId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      this.prisma.projectComponent.findMany({
        where: { projectId },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
    ]);

    return {
      epics: epics.map((item) => this.toEpic(item)),
      milestones: milestones.map((item) => this.toMilestone(item)),
      releases: releases.map((item) => this.toRelease(item)),
      components: components.map((item) => this.toComponent(item)),
    };
  }

  async createEpic(
    userId: string,
    organizationId: string,
    projectId: string,
    dto: CreatePlanningItemDto,
  ): Promise<ProjectEpicView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const sortOrder = await this.nextSortOrder("projectEpic", projectId);
    const epic = await this.prisma.projectEpic.create({
      data: {
        projectId,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        status: dto.status ?? "PLANNED",
        sortOrder,
      },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_EPIC_CREATED,
      resourceType: "project_epic",
      resourceId: epic.id,
      metadata: { projectId, name: epic.name },
    });

    return this.toEpic(epic);
  }

  async updateEpic(
    userId: string,
    organizationId: string,
    projectId: string,
    epicId: string,
    dto: UpdatePlanningItemDto,
  ): Promise<ProjectEpicView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectEpic.findFirst({
      where: { id: epicId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.structureItemNotFound("Epic");
    }

    const epic = await this.prisma.projectEpic.update({
      where: { id: epicId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_EPIC_UPDATED,
      resourceType: "project_epic",
      resourceId: epic.id,
      metadata: { projectId, name: epic.name, fields: Object.keys(dto) },
    });

    return this.toEpic(epic);
  }

  async deleteEpic(
    userId: string,
    organizationId: string,
    projectId: string,
    epicId: string,
  ): Promise<void> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectEpic.findFirst({
      where: { id: epicId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.structureItemNotFound("Epic");
    }

    await this.prisma.projectEpic.delete({ where: { id: epicId } });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_EPIC_DELETED,
      resourceType: "project_epic",
      resourceId: epicId,
      metadata: { projectId, name: existing.name },
    });
  }

  async createMilestone(
    userId: string,
    organizationId: string,
    projectId: string,
    dto: CreateMilestoneDto,
  ): Promise<ProjectMilestoneView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const sortOrder = await this.nextSortOrder("projectMilestone", projectId);
    const milestone = await this.prisma.projectMilestone.create({
      data: {
        projectId,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        status: dto.status ?? "PLANNED",
        sortOrder,
      },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_MILESTONE_CREATED,
      resourceType: "project_milestone",
      resourceId: milestone.id,
      metadata: { projectId, name: milestone.name },
    });

    return this.toMilestone(milestone);
  }

  async updateMilestone(
    userId: string,
    organizationId: string,
    projectId: string,
    milestoneId: string,
    dto: UpdateMilestoneDto,
  ): Promise<ProjectMilestoneView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectMilestone.findFirst({
      where: { id: milestoneId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.structureItemNotFound("Milestone");
    }

    const milestone = await this.prisma.projectMilestone.update({
      where: { id: milestoneId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_MILESTONE_UPDATED,
      resourceType: "project_milestone",
      resourceId: milestone.id,
      metadata: { projectId, name: milestone.name, fields: Object.keys(dto) },
    });

    return this.toMilestone(milestone);
  }

  async deleteMilestone(
    userId: string,
    organizationId: string,
    projectId: string,
    milestoneId: string,
  ): Promise<void> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectMilestone.findFirst({
      where: { id: milestoneId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.structureItemNotFound("Milestone");
    }

    await this.prisma.projectMilestone.delete({ where: { id: milestoneId } });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_MILESTONE_DELETED,
      resourceType: "project_milestone",
      resourceId: milestoneId,
      metadata: { projectId, name: existing.name },
    });
  }

  async createRelease(
    userId: string,
    organizationId: string,
    projectId: string,
    dto: CreateReleaseDto,
  ): Promise<ProjectReleaseView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const sortOrder = await this.nextSortOrder("projectRelease", projectId);
    const status = dto.status ?? "PLANNED";
    const release = await this.prisma.projectRelease.create({
      data: {
        projectId,
        name: dto.name.trim(),
        version: dto.version?.trim() || null,
        description: dto.description?.trim() || null,
        status,
        releasedAt:
          dto.releasedAt != null
            ? new Date(dto.releasedAt)
            : status === "RELEASED"
              ? new Date()
              : null,
        sortOrder,
      },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_RELEASE_CREATED,
      resourceType: "project_release",
      resourceId: release.id,
      metadata: { projectId, name: release.name, version: release.version },
    });

    return this.toRelease(release);
  }

  async updateRelease(
    userId: string,
    organizationId: string,
    projectId: string,
    releaseId: string,
    dto: UpdateReleaseDto,
  ): Promise<ProjectReleaseView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectRelease.findFirst({
      where: { id: releaseId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.structureItemNotFound("Release");
    }

    const release = await this.prisma.projectRelease.update({
      where: { id: releaseId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.version !== undefined
          ? { version: dto.version?.trim() || null }
          : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.releasedAt !== undefined
          ? { releasedAt: dto.releasedAt ? new Date(dto.releasedAt) : null }
          : dto.status === "RELEASED" && !existing.releasedAt
            ? { releasedAt: new Date() }
            : dto.status && dto.status !== "RELEASED"
              ? { releasedAt: null }
              : {}),
      },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_RELEASE_UPDATED,
      resourceType: "project_release",
      resourceId: release.id,
      metadata: { projectId, name: release.name, fields: Object.keys(dto) },
    });

    return this.toRelease(release);
  }

  async deleteRelease(
    userId: string,
    organizationId: string,
    projectId: string,
    releaseId: string,
  ): Promise<void> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectRelease.findFirst({
      where: { id: releaseId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.structureItemNotFound("Release");
    }

    await this.prisma.projectRelease.delete({ where: { id: releaseId } });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_RELEASE_DELETED,
      resourceType: "project_release",
      resourceId: releaseId,
      metadata: { projectId, name: existing.name },
    });
  }

  async createComponent(
    userId: string,
    organizationId: string,
    projectId: string,
    dto: CreateComponentDto,
  ): Promise<ProjectComponentView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const sortOrder = await this.nextSortOrder("projectComponent", projectId);

    try {
      const component = await this.prisma.projectComponent.create({
        data: {
          projectId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          sortOrder,
        },
      });

      await this.audit.record({
        organizationId,
        actorUserId: userId,
        action: AuditAction.PROJECT_COMPONENT_CREATED,
        resourceType: "project_component",
        resourceId: component.id,
        metadata: { projectId, name: component.name },
      });

      return this.toComponent(component);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw ProjectErrors.componentNameTaken();
      }
      throw error;
    }
  }

  async updateComponent(
    userId: string,
    organizationId: string,
    projectId: string,
    componentId: string,
    dto: UpdateComponentDto,
  ): Promise<ProjectComponentView> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectComponent.findFirst({
      where: { id: componentId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.structureItemNotFound("Component");
    }

    try {
      const component = await this.prisma.projectComponent.update({
        where: { id: componentId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        },
      });

      await this.audit.record({
        organizationId,
        actorUserId: userId,
        action: AuditAction.PROJECT_COMPONENT_UPDATED,
        resourceType: "project_component",
        resourceId: component.id,
        metadata: { projectId, name: component.name, fields: Object.keys(dto) },
      });

      return this.toComponent(component);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw ProjectErrors.componentNameTaken();
      }
      throw error;
    }
  }

  async deleteComponent(
    userId: string,
    organizationId: string,
    projectId: string,
    componentId: string,
  ): Promise<void> {
    await this.orgs.requireMembership(userId, organizationId);
    await this.projects.requireProject(organizationId, projectId);

    const existing = await this.prisma.projectComponent.findFirst({
      where: { id: componentId, projectId },
    });
    if (!existing) {
      throw ProjectErrors.structureItemNotFound("Component");
    }

    await this.prisma.projectComponent.delete({ where: { id: componentId } });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.PROJECT_COMPONENT_DELETED,
      resourceType: "project_component",
      resourceId: componentId,
      metadata: { projectId, name: existing.name },
    });
  }

  private async nextSortOrder(
    model: "projectEpic" | "projectMilestone" | "projectRelease" | "projectComponent",
    projectId: string,
  ): Promise<number> {
    const latest =
      model === "projectEpic"
        ? await this.prisma.projectEpic.findFirst({
            where: { projectId },
            orderBy: { sortOrder: "desc" },
            select: { sortOrder: true },
          })
        : model === "projectMilestone"
          ? await this.prisma.projectMilestone.findFirst({
              where: { projectId },
              orderBy: { sortOrder: "desc" },
              select: { sortOrder: true },
            })
          : model === "projectRelease"
            ? await this.prisma.projectRelease.findFirst({
                where: { projectId },
                orderBy: { sortOrder: "desc" },
                select: { sortOrder: true },
              })
            : await this.prisma.projectComponent.findFirst({
                where: { projectId },
                orderBy: { sortOrder: "desc" },
                select: { sortOrder: true },
              });

    return (latest?.sortOrder ?? -1) + 1;
  }

  private toEpic(item: ProjectEpic): ProjectEpicView {
    return {
      id: item.id,
      projectId: item.projectId,
      name: item.name,
      description: item.description,
      status: item.status,
      sortOrder: item.sortOrder,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  private toMilestone(item: ProjectMilestone): ProjectMilestoneView {
    return {
      id: item.id,
      projectId: item.projectId,
      name: item.name,
      description: item.description,
      dueDate: item.dueDate?.toISOString() ?? null,
      status: item.status,
      sortOrder: item.sortOrder,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  private toRelease(item: ProjectRelease): ProjectReleaseView {
    return {
      id: item.id,
      projectId: item.projectId,
      name: item.name,
      version: item.version,
      description: item.description,
      status: item.status,
      releasedAt: item.releasedAt?.toISOString() ?? null,
      sortOrder: item.sortOrder,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  private toComponent(item: ProjectComponent): ProjectComponentView {
    return {
      id: item.id,
      projectId: item.projectId,
      name: item.name,
      description: item.description,
      sortOrder: item.sortOrder,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }
}
