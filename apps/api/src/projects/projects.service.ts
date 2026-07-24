import { Injectable } from "@nestjs/common";
import type { Project, Workspace } from "@wegrowhq/db";
import { Prisma } from "@wegrowhq/db";
import {
  AuditAction,
  defaultProjectSettings,
  normalizeProjectSettings,
  type ProjectDetail,
  type ProjectSettings,
  type ProjectStatus,
  type ProjectSummary,
  type ProjectTemplateDefinition,
  type ProjectTemplateView,
} from "@wegrowhq/types";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateProjectDto, UpdateProjectDto } from "./dto/project.dto";
import { ProjectErrors } from "./project.errors";
import { isValidKey, isValidSlug, keyify, slugify } from "./project.key";
import {
  assertValidProjectSettings,
  mergeProjectSettings,
} from "./project-settings";
import {
  listBuiltinProjectTemplates,
  resolveProjectTemplate,
} from "./project-templates";

type ProjectWithWorkspace = Project & {
  workspace: Pick<Workspace, "id" | "name" | "slug">;
};

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgs: OrgsService,
    private readonly audit: AuditService,
  ) {}

  listTemplates(): ProjectTemplateView[] {
    return listBuiltinProjectTemplates();
  }

  async create(
    userId: string,
    organizationId: string,
    dto: CreateProjectDto,
  ): Promise<ProjectDetail> {
    await this.orgs.requireMembership(userId, organizationId);

    const name = dto.name.trim();
    const key = (dto.key?.trim().toUpperCase() || keyify(name)).toUpperCase();
    const baseSlug = dto.slug?.trim().toLowerCase() || slugify(name);
    const template = dto.templateId
      ? resolveProjectTemplate(dto.templateId.trim())
      : null;

    if (!isValidKey(key)) {
      throw ProjectErrors.invalidKey();
    }
    if (!isValidSlug(baseSlug)) {
      throw ProjectErrors.invalidSlug();
    }

    const workspace = await this.resolveWorkspace(
      organizationId,
      dto.workspaceId,
    );
    const slug = await this.ensureUniqueSlug(organizationId, baseSlug);
    const uniqueKey = await this.ensureUniqueKey(organizationId, key);
    const settings = this.settingsForCreate(template);

    try {
      const project = await this.prisma.$transaction(async (tx) => {
        const created = await tx.project.create({
          data: {
            organizationId,
            workspaceId: workspace.id,
            name,
            key: uniqueKey,
            slug,
            description: dto.description?.trim() || null,
            createdById: userId,
            settings: settings as Prisma.InputJsonValue,
          },
          include: {
            workspace: { select: { id: true, name: true, slug: true } },
          },
        });

        if (template) {
          await this.applyTemplate(tx, created.id, template);
        }

        return created;
      });

      await this.audit.record({
        organizationId,
        actorUserId: userId,
        action: AuditAction.PROJECT_CREATED,
        resourceType: "project",
        resourceId: project.id,
        metadata: {
          name: project.name,
          key: project.key,
          slug: project.slug,
          workspaceId: project.workspaceId,
          templateId: template?.id ?? null,
        },
      });

      if (template) {
        await this.audit.record({
          organizationId,
          actorUserId: userId,
          action: AuditAction.PROJECT_TEMPLATE_APPLIED,
          resourceType: "project",
          resourceId: project.id,
          metadata: {
            templateId: template.id,
            templateName: template.name,
            epicCount: template.epics.length,
            milestoneCount: template.milestones.length,
            releaseCount: template.releases.length,
            componentCount: template.components.length,
          },
        });
      }

      return this.toDetail(project);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const target = error.meta?.target;
        if (Array.isArray(target) && target.includes("key")) {
          throw ProjectErrors.keyTaken();
        }
        throw ProjectErrors.slugTaken();
      }
      throw error;
    }
  }

  private settingsForCreate(
    template: ProjectTemplateDefinition | null,
  ): ProjectSettings {
    const settings = defaultProjectSettings({
      templateId: template?.id,
      workflow: template?.workflow,
      customFields: template?.customFields,
    });
    assertValidProjectSettings(settings);
    return settings;
  }

  private async applyTemplate(
    tx: Prisma.TransactionClient,
    projectId: string,
    template: ProjectTemplateDefinition,
  ): Promise<void> {
    const createdAt = Date.now();

    if (template.epics.length > 0) {
      await tx.projectEpic.createMany({
        data: template.epics.map((epic, index) => ({
          projectId,
          name: epic.name,
          description: epic.description ?? null,
          sortOrder: index,
        })),
      });
    }

    if (template.milestones.length > 0) {
      await tx.projectMilestone.createMany({
        data: template.milestones.map((milestone, index) => ({
          projectId,
          name: milestone.name,
          description: milestone.description ?? null,
          dueDate:
            milestone.dueOffsetDays != null
              ? new Date(
                  createdAt + milestone.dueOffsetDays * 24 * 60 * 60 * 1000,
                )
              : null,
          sortOrder: index,
        })),
      });
    }

    if (template.releases.length > 0) {
      await tx.projectRelease.createMany({
        data: template.releases.map((release, index) => ({
          projectId,
          name: release.name,
          version: release.version ?? null,
          description: release.description ?? null,
          sortOrder: index,
        })),
      });
    }

    if (template.components.length > 0) {
      await tx.projectComponent.createMany({
        data: template.components.map((component, index) => ({
          projectId,
          name: component.name,
          description: component.description ?? null,
          sortOrder: index,
        })),
      });
    }
  }

  async listForOrg(
    userId: string,
    organizationId: string,
    options: { workspaceId?: string; status?: ProjectStatus } = {},
  ): Promise<ProjectSummary[]> {
    await this.orgs.requireMembership(userId, organizationId);

    const projects = await this.prisma.project.findMany({
      where: {
        organizationId,
        ...(options.workspaceId ? { workspaceId: options.workspaceId } : {}),
        ...(options.status ? { status: options.status } : {}),
      },
      orderBy: { createdAt: "asc" },
    });

    return projects.map((project) => this.toSummary(project));
  }

  async getForOrg(
    userId: string,
    organizationId: string,
    projectId: string,
  ): Promise<ProjectDetail> {
    await this.orgs.requireMembership(userId, organizationId);

    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId },
      include: {
        workspace: { select: { id: true, name: true, slug: true } },
      },
    });

    if (!project) {
      throw ProjectErrors.notFound();
    }

    return this.toDetail(project);
  }

  async requireProject(
    organizationId: string,
    projectId: string,
  ): Promise<Project> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId },
    });

    if (!project) {
      throw ProjectErrors.notFound();
    }

    return project;
  }

  async update(
    userId: string,
    organizationId: string,
    projectId: string,
    dto: UpdateProjectDto,
  ): Promise<ProjectDetail> {
    await this.orgs.requireMembership(userId, organizationId);

    const existing = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId },
    });

    if (!existing) {
      throw ProjectErrors.notFound();
    }

    const data: Prisma.ProjectUpdateInput = {};
    let nextSettings: ProjectSettings | null = null;

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }

    if (dto.slug !== undefined) {
      const slug = dto.slug.trim().toLowerCase();
      if (!isValidSlug(slug)) {
        throw ProjectErrors.invalidSlug();
      }
      data.slug = slug;
    }

    if (dto.description !== undefined) {
      data.description = dto.description?.trim() || null;
    }

    if (dto.status !== undefined) {
      data.status = dto.status;
    }

    if (dto.settings !== undefined) {
      nextSettings = mergeProjectSettings(
        existing.settings,
        dto.settings as ProjectSettings,
      );
      assertValidProjectSettings(nextSettings);
      data.settings = nextSettings as Prisma.InputJsonValue;
    }

    if (dto.workspaceId !== undefined) {
      const workspace = await this.resolveWorkspace(
        organizationId,
        dto.workspaceId,
      );
      data.workspace = { connect: { id: workspace.id } };
    }

    try {
      const project = await this.prisma.project.update({
        where: { id: projectId },
        data,
        include: {
          workspace: { select: { id: true, name: true, slug: true } },
        },
      });

      await this.audit.record({
        organizationId,
        actorUserId: userId,
        action: AuditAction.PROJECT_UPDATED,
        resourceType: "project",
        resourceId: project.id,
        metadata: {
          name: project.name,
          key: project.key,
          slug: project.slug,
          status: project.status,
          fields: Object.keys(dto),
        },
      });

      if (nextSettings) {
        await this.audit.record({
          organizationId,
          actorUserId: userId,
          action: AuditAction.PROJECT_SETTINGS_UPDATED,
          resourceType: "project",
          resourceId: project.id,
          metadata: {
            workflowStatusCount: nextSettings.workflow?.statuses.length ?? 0,
            customFieldCount: nextSettings.customFields?.length ?? 0,
            templateId: nextSettings.templateId ?? null,
          },
        });
      }

      return this.toDetail(project);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw ProjectErrors.slugTaken();
      }
      throw error;
    }
  }

  private async resolveWorkspace(
    organizationId: string,
    workspaceId?: string,
  ): Promise<Workspace> {
    if (workspaceId) {
      const workspace = await this.prisma.workspace.findFirst({
        where: { id: workspaceId, organizationId },
      });
      if (!workspace) {
        throw ProjectErrors.workspaceNotFound();
      }
      return workspace;
    }

    const workspace = await this.prisma.workspace.findFirst({
      where: { organizationId },
      orderBy: { createdAt: "asc" },
    });

    if (!workspace) {
      throw ProjectErrors.workspaceNotFound();
    }

    return workspace;
  }

  private async ensureUniqueSlug(
    organizationId: string,
    base: string,
  ): Promise<string> {
    let candidate = base;
    let suffix = 2;

    while (
      await this.prisma.project.findFirst({
        where: { organizationId, slug: candidate },
      })
    ) {
      const truncated = base.slice(0, Math.max(1, 64 - `-${suffix}`.length));
      candidate = `${truncated}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  private async ensureUniqueKey(
    organizationId: string,
    base: string,
  ): Promise<string> {
    let candidate = base;
    let suffix = 2;

    while (
      await this.prisma.project.findFirst({
        where: { organizationId, key: candidate },
      })
    ) {
      const suffixText = String(suffix);
      const truncated = base.slice(0, Math.max(1, 10 - suffixText.length));
      candidate = `${truncated}${suffixText}`;
      suffix += 1;
      if (!isValidKey(candidate)) {
        candidate = `P${suffixText}`.padEnd(2, "0").slice(0, 10);
      }
    }

    return candidate;
  }

  private toSummary(project: Project): ProjectSummary {
    return {
      id: project.id,
      organizationId: project.organizationId,
      workspaceId: project.workspaceId,
      name: project.name,
      key: project.key,
      slug: project.slug,
      description: project.description,
      status: project.status,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    };
  }

  private toDetail(project: ProjectWithWorkspace): ProjectDetail {
    return {
      ...this.toSummary(project),
      settings: normalizeProjectSettings(project.settings),
      workspaceName: project.workspace.name,
      workspaceSlug: project.workspace.slug,
      createdById: project.createdById,
    };
  }
}
