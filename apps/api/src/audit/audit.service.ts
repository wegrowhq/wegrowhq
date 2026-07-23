import { Injectable, Logger } from "@nestjs/common";
import { Prisma } from "@wegrowhq/db";
import type { ListAuditEventsResponse } from "@wegrowhq/types";
import { OrgErrors } from "../orgs/org.errors";
import { PrismaService } from "../prisma/prisma.service";

export interface RecordAuditEventInput {
  organizationId?: string | null;
  actorUserId?: string | null;
  actorApiKeyId?: string | null;
  action: string;
  resourceType?: string | null;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Best-effort append. Never throws — audit failures must not break domain flows.
   */
  async record(input: RecordAuditEventInput): Promise<void> {
    try {
      await this.prisma.auditEvent.create({
        data: {
          organizationId: input.organizationId ?? null,
          actorUserId: input.actorUserId ?? null,
          actorApiKeyId: input.actorApiKeyId ?? null,
          action: input.action,
          resourceType: input.resourceType ?? null,
          resourceId: input.resourceId ?? null,
          metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to record audit event ${input.action}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async listForOrg(
    userId: string,
    organizationId: string,
    options: { limit?: number; cursor?: string } = {},
  ): Promise<ListAuditEventsResponse> {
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

    const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);

    const events = await this.prisma.auditEvent.findMany({
      where: { organizationId },
      include: {
        actorUser: {
          select: {
            id: true,
            displayName: true,
            email: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(options.cursor
        ? {
            cursor: { id: options.cursor },
            skip: 1,
          }
        : {}),
    });

    const hasMore = events.length > limit;
    const page = hasMore ? events.slice(0, limit) : events;
    const last = page[page.length - 1];

    return {
      events: page.map((event) => ({
        id: event.id,
        organizationId: event.organizationId,
        action: event.action,
        actorUserId: event.actorUserId,
        actorDisplayName: event.actorUser?.displayName ?? null,
        actorEmail: event.actorUser?.email ?? null,
        actorApiKeyId: event.actorApiKeyId,
        resourceType: event.resourceType,
        resourceId: event.resourceId,
        metadata: event.metadata as Record<string, unknown>,
        createdAt: event.createdAt.toISOString(),
      })),
      nextCursor: hasMore && last ? last.id : null,
    };
  }
}
