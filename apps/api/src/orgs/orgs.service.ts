import { Inject, Injectable } from "@nestjs/common";
import type {
  Organization,
  OrganizationInvite,
  OrganizationMember,
  Workspace,
} from "@wegrowhq/db";
import { Prisma } from "@wegrowhq/db";
import type {
  CreateOrganizationInviteResponse,
  OrganizationDetail,
  OrganizationInvitePreview,
  OrganizationInviteStatus,
  OrganizationInviteView,
  OrganizationMemberView,
  OrganizationSettings,
  OrganizationSummary,
  Role,
  WorkspaceSummary,
} from "@wegrowhq/types";
import { AuditAction } from "@wegrowhq/types";
import {
  createOrganizationInviteToken,
  hashToken,
} from "../auth/auth.tokens";
import { AuditService } from "../audit/audit.service";
import { APP_ENV } from "../config/config.module";
import type { AppEnv } from "../config/env";
import { EmailDispatchService } from "../email/email-dispatch.service";
import { PrismaService } from "../prisma/prisma.service";
import { ORGANIZATION_INVITE_TTL_MS } from "./org.constants";
import { OrgErrors } from "./org.errors";
import { isValidSlug, slugify } from "./org.slug";
import type {
  AcceptOrganizationInviteDto,
  CreateOrganizationInviteDto,
} from "./dto/invite.dto";
import type { CreateOrganizationDto, UpdateOrganizationDto } from "./dto/org.dto";

type MemberWithUser = OrganizationMember & {
  user: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
  };
};

const ROLE_LABELS: Record<Exclude<Role, "OWNER">, string> = {
  ADMIN: "Admin",
  PROJECT_MANAGER: "Project Manager",
  DEVELOPER: "Developer",
  QA_ENGINEER: "QA Engineer",
  VIEWER: "Viewer",
};

@Injectable()
export class OrgsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailDispatch: EmailDispatchService,
    private readonly audit: AuditService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  async create(
    userId: string,
    dto: CreateOrganizationDto,
  ): Promise<OrganizationDetail> {
    const name = dto.name.trim();
    const baseSlug = dto.slug?.trim().toLowerCase() || slugify(name);

    if (!isValidSlug(baseSlug)) {
      throw OrgErrors.invalidSlug();
    }

    const slug = await this.ensureUniqueSlug(baseSlug);

    try {
      const organization = await this.prisma.organization.create({
        data: {
          name,
          slug,
          members: {
            create: {
              userId,
              role: "OWNER",
            },
          },
          workspaces: {
            create: {
              name: "Default",
              slug: "default",
            },
          },
        },
        include: {
          workspaces: { orderBy: { createdAt: "asc" } },
          _count: { select: { members: true } },
        },
      });

      await this.audit.record({
        organizationId: organization.id,
        actorUserId: userId,
        action: AuditAction.ORG_CREATED,
        resourceType: "organization",
        resourceId: organization.id,
        metadata: { name: organization.name, slug: organization.slug },
      });

      return this.toDetail(organization, "OWNER");
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw OrgErrors.slugTaken();
      }
      throw error;
    }
  }

  async listForUser(userId: string): Promise<OrganizationSummary[]> {
    const memberships = await this.prisma.organizationMember.findMany({
      where: { userId },
      include: { organization: true },
      orderBy: { createdAt: "asc" },
    });

    return memberships.map((membership) =>
      this.toSummary(membership.organization, membership.role),
    );
  }

  async getForUser(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationDetail> {
    const membership = await this.requireMembership(userId, organizationId);

    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      include: {
        workspaces: { orderBy: { createdAt: "asc" } },
        _count: { select: { members: true } },
      },
    });

    return this.toDetail(organization, membership.role);
  }

  async update(
    userId: string,
    organizationId: string,
    dto: UpdateOrganizationDto,
  ): Promise<OrganizationDetail> {
    await this.requireMembership(userId, organizationId);

    const data: Prisma.OrganizationUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }

    if (dto.slug !== undefined) {
      const slug = dto.slug.trim().toLowerCase();
      if (!isValidSlug(slug)) {
        throw OrgErrors.invalidSlug();
      }
      data.slug = slug;
    }

    if (dto.logoUrl !== undefined) {
      data.logoUrl = dto.logoUrl;
    }

    if (dto.settings !== undefined) {
      data.settings = dto.settings as Prisma.InputJsonValue;
    }

    try {
      const organization = await this.prisma.organization.update({
        where: { id: organizationId },
        data,
        include: {
          workspaces: { orderBy: { createdAt: "asc" } },
          _count: { select: { members: true } },
          members: {
            where: { userId },
            take: 1,
          },
        },
      });

      const role = organization.members[0]?.role;
      if (!role) {
        throw OrgErrors.notAMember();
      }

      await this.audit.record({
        organizationId,
        actorUserId: userId,
        action: AuditAction.ORG_UPDATED,
        resourceType: "organization",
        resourceId: organizationId,
        metadata: {
          name: organization.name,
          slug: organization.slug,
          fields: Object.keys(dto),
        },
      });

      return this.toDetail(organization, role);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw OrgErrors.slugTaken();
      }
      throw error;
    }
  }

  async listMembers(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationMemberView[]> {
    await this.requireMembership(userId, organizationId);

    const members = await this.prisma.organizationMember.findMany({
      where: { organizationId },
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

    return members.map((member) => this.toMemberView(member));
  }

  async createInvite(
    invitedById: string,
    organizationId: string,
    dto: CreateOrganizationInviteDto,
  ): Promise<CreateOrganizationInviteResponse> {
    await this.requireMembership(invitedById, organizationId);

    const email = dto.email.trim().toLowerCase();
    const role = dto.role ?? "DEVELOPER";

    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      const existingMember = await this.prisma.organizationMember.findUnique({
        where: {
          organizationId_userId: {
            organizationId,
            userId: existingUser.id,
          },
        },
      });
      if (existingMember) {
        throw OrgErrors.alreadyAMember();
      }
    }

    await this.prisma.organizationInvite.updateMany({
      where: {
        organizationId,
        email,
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    const token = createOrganizationInviteToken();
    const invite = await this.prisma.organizationInvite.create({
      data: {
        organizationId,
        email,
        role,
        tokenHash: hashToken(token),
        invitedById,
        expiresAt: new Date(Date.now() + ORGANIZATION_INVITE_TTL_MS),
      },
    });

    const inviter = await this.prisma.user.findUniqueOrThrow({
      where: { id: invitedById },
    });

    const inviteUrl = `${this.env.WEB_ORIGIN}/invites/accept?token=${encodeURIComponent(token)}`;
    await this.emailDispatch.sendOrganizationInvite({
      to: email,
      organizationName: organization.name,
      inviterName: inviter.displayName,
      role: ROLE_LABELS[role],
      inviteUrl,
    });

    const response: CreateOrganizationInviteResponse = {
      invite: this.toInviteView(invite),
    };

    if (
      this.env.NODE_ENV === "development" &&
      this.env.EMAIL_PROVIDER === "console"
    ) {
      response.inviteToken = token;
    }

    await this.audit.record({
      organizationId,
      actorUserId: invitedById,
      action: AuditAction.ORG_INVITE_CREATED,
      resourceType: "organization_invite",
      resourceId: invite.id,
      metadata: { email, role },
    });

    return response;
  }

  async listInvites(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationInviteView[]> {
    await this.requireMembership(userId, organizationId);

    const invites = await this.prisma.organizationInvite.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    });

    return invites.map((invite) => this.toInviteView(invite));
  }

  async revokeInvite(
    userId: string,
    organizationId: string,
    inviteId: string,
  ): Promise<OrganizationInviteView> {
    await this.requireMembership(userId, organizationId);

    const invite = await this.prisma.organizationInvite.findFirst({
      where: { id: inviteId, organizationId },
    });

    if (!invite) {
      throw OrgErrors.inviteNotFound();
    }

    if (invite.acceptedAt) {
      throw OrgErrors.inviteAlreadyAccepted();
    }

    if (invite.revokedAt) {
      return this.toInviteView(invite);
    }

    const updated = await this.prisma.organizationInvite.update({
      where: { id: invite.id },
      data: { revokedAt: new Date() },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ORG_INVITE_REVOKED,
      resourceType: "organization_invite",
      resourceId: invite.id,
      metadata: { email: invite.email, role: invite.role },
    });

    return this.toInviteView(updated);
  }

  async previewInvite(token: string): Promise<OrganizationInvitePreview> {
    const invite = await this.findInviteByToken(token);
    return this.toInvitePreview(invite);
  }

  async acceptInvite(
    userId: string,
    dto: AcceptOrganizationInviteDto,
  ): Promise<OrganizationDetail> {
    const invite = await this.findInviteByToken(dto.token);
    this.assertInviteAcceptable(invite);

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });

    if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
      throw OrgErrors.inviteEmailMismatch();
    }

    const existingMember = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: invite.organizationId,
          userId,
        },
      },
    });

    if (existingMember) {
      await this.prisma.organizationInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });
      await this.audit.record({
        organizationId: invite.organizationId,
        actorUserId: userId,
        action: AuditAction.ORG_INVITE_ACCEPTED,
        resourceType: "organization_invite",
        resourceId: invite.id,
        metadata: { email: invite.email, role: invite.role, alreadyMember: true },
      });
      return this.getForUser(userId, invite.organizationId);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.organizationMember.create({
        data: {
          organizationId: invite.organizationId,
          userId,
          role: invite.role,
        },
      });
      await tx.organizationInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });
    });

    await this.audit.record({
      organizationId: invite.organizationId,
      actorUserId: userId,
      action: AuditAction.ORG_INVITE_ACCEPTED,
      resourceType: "organization_invite",
      resourceId: invite.id,
      metadata: { email: invite.email, role: invite.role },
    });

    return this.getForUser(userId, invite.organizationId);
  }

  async requireMembership(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationMember> {
    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: { organizationId, userId },
      },
    });

    if (!membership) {
      const org = await this.prisma.organization.findUnique({
        where: { id: organizationId },
      });
      if (!org) {
        throw OrgErrors.notFound();
      }
      throw OrgErrors.notAMember();
    }

    return membership;
  }

  private async findInviteByToken(
    token: string,
  ): Promise<OrganizationInvite & { organization: Organization }> {
    const invite = await this.prisma.organizationInvite.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { organization: true },
    });

    if (!invite) {
      throw OrgErrors.inviteNotFound();
    }

    return invite;
  }

  private assertInviteAcceptable(
    invite: OrganizationInvite,
  ): void {
    if (invite.acceptedAt) {
      throw OrgErrors.inviteAlreadyAccepted();
    }
    if (invite.revokedAt) {
      throw OrgErrors.inviteRevoked();
    }
    if (invite.expiresAt.getTime() <= Date.now()) {
      throw OrgErrors.inviteExpired();
    }
  }

  private inviteStatus(invite: OrganizationInvite): OrganizationInviteStatus {
    if (invite.acceptedAt) return "accepted";
    if (invite.revokedAt) return "revoked";
    if (invite.expiresAt.getTime() <= Date.now()) return "expired";
    return "pending";
  }

  private toInviteView(invite: OrganizationInvite): OrganizationInviteView {
    return {
      id: invite.id,
      organizationId: invite.organizationId,
      email: invite.email,
      role: invite.role,
      status: this.inviteStatus(invite),
      invitedById: invite.invitedById,
      expiresAt: invite.expiresAt.toISOString(),
      acceptedAt: invite.acceptedAt?.toISOString() ?? null,
      revokedAt: invite.revokedAt?.toISOString() ?? null,
      createdAt: invite.createdAt.toISOString(),
    };
  }

  private toInvitePreview(
    invite: OrganizationInvite & { organization: Organization },
  ): OrganizationInvitePreview {
    return {
      organizationName: invite.organization.name,
      organizationSlug: invite.organization.slug,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt.toISOString(),
      status: this.inviteStatus(invite),
    };
  }

  private async ensureUniqueSlug(base: string): Promise<string> {
    let candidate = base;
    let suffix = 2;

    while (await this.prisma.organization.findUnique({ where: { slug: candidate } })) {
      const truncated = base.slice(0, Math.max(1, 64 - `-${suffix}`.length));
      candidate = `${truncated}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  private toSummary(
    organization: Organization,
    role: Role,
  ): OrganizationSummary {
    return {
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      logoUrl: organization.logoUrl,
      role,
      createdAt: organization.createdAt.toISOString(),
    };
  }

  private toDetail(
    organization: Organization & {
      workspaces: Workspace[];
      _count: { members: number };
    },
    role: Role,
  ): OrganizationDetail {
    return {
      ...this.toSummary(organization, role),
      settings: organization.settings as OrganizationSettings,
      workspaces: organization.workspaces.map((workspace) =>
        this.toWorkspace(workspace),
      ),
      memberCount: organization._count.members,
    };
  }

  private toWorkspace(workspace: Workspace): WorkspaceSummary {
    return {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      createdAt: workspace.createdAt.toISOString(),
    };
  }

  private toMemberView(member: MemberWithUser): OrganizationMemberView {
    return {
      id: member.id,
      userId: member.user.id,
      email: member.user.email,
      displayName: member.user.displayName,
      avatarUrl: member.user.avatarUrl,
      role: member.role,
      createdAt: member.createdAt.toISOString(),
    };
  }
}
