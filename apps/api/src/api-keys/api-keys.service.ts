import { Injectable } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type { OrganizationApiKey } from "@wegrowhq/db";
import {
  DEFAULT_API_KEY_SCOPES,
  AuditAction,
  type CreateOrganizationApiKeyResponse,
  type OrganizationApiKeyStatus,
  type OrganizationApiKeyView,
  type Permission,
} from "@wegrowhq/types";
import { hashToken } from "../auth/auth.tokens";
import type { JwtPayload } from "../auth/strategies/jwt.strategy";
import { AuditService } from "../audit/audit.service";
import { OrgsService } from "../orgs/orgs.service";
import { PrismaService } from "../prisma/prisma.service";
import { PermissionsService } from "../rbac/permissions.service";
import {
  API_KEY_DISPLAY_PREFIX_LENGTH,
  API_KEY_PREFIX,
} from "./api-key.constants";
import { ApiKeyErrors } from "./api-key.errors";
import type { CreateOrganizationApiKeyDto } from "./dto/api-key.dto";

@Injectable()
export class ApiKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgs: OrgsService,
    private readonly permissions: PermissionsService,
    private readonly audit: AuditService,
  ) {}

  async create(
    userId: string,
    organizationId: string,
    dto: CreateOrganizationApiKeyDto,
  ): Promise<CreateOrganizationApiKeyResponse> {
    const membership = await this.orgs.requireMembership(
      userId,
      organizationId,
    );

    const creatorPermissions = this.permissions.getEffectivePermissions({
      orgId: organizationId,
      userId,
      role: membership.role,
    });

    const scopes = this.resolveScopes(dto.scopes, creatorPermissions);

    const secret = this.generateSecret();
    const keyPrefix = `${API_KEY_PREFIX}${secret.slice(
      API_KEY_PREFIX.length,
      API_KEY_PREFIX.length + API_KEY_DISPLAY_PREFIX_LENGTH,
    )}`;

    let expiresAt: Date | null = null;
    if (dto.expiresAt) {
      expiresAt = new Date(dto.expiresAt);
      if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= Date.now()) {
        throw ApiKeyErrors.invalidExpiry();
      }
    }

    const record = await this.prisma.organizationApiKey.create({
      data: {
        organizationId,
        name: dto.name.trim(),
        keyPrefix,
        keyHash: hashToken(secret),
        scopes,
        createdById: userId,
        expiresAt,
      },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ORG_API_KEY_CREATED,
      resourceType: "organization_api_key",
      resourceId: record.id,
      metadata: {
        name: record.name,
        keyPrefix: record.keyPrefix,
        scopes: record.scopes,
      },
    });

    return {
      apiKey: this.toView(record),
      secret,
    };
  }

  async list(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationApiKeyView[]> {
    await this.orgs.requireMembership(userId, organizationId);

    const keys = await this.prisma.organizationApiKey.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    });

    return keys.map((key) => this.toView(key));
  }

  async revoke(
    userId: string,
    organizationId: string,
    apiKeyId: string,
  ): Promise<OrganizationApiKeyView> {
    await this.orgs.requireMembership(userId, organizationId);

    const key = await this.prisma.organizationApiKey.findFirst({
      where: { id: apiKeyId, organizationId },
    });

    if (!key) {
      throw ApiKeyErrors.notFound();
    }

    if (key.revokedAt) {
      return this.toView(key);
    }

    const updated = await this.prisma.organizationApiKey.update({
      where: { id: key.id },
      data: { revokedAt: new Date() },
    });

    await this.audit.record({
      organizationId,
      actorUserId: userId,
      action: AuditAction.ORG_API_KEY_REVOKED,
      resourceType: "organization_api_key",
      resourceId: key.id,
      metadata: {
        name: key.name,
        keyPrefix: key.keyPrefix,
      },
    });

    return this.toView(updated);
  }

  /**
   * Authenticate a raw API key secret. Updates lastUsedAt asynchronously.
   * Returns null when the token is not an API key or is invalid.
   */
  async authenticate(rawToken: string): Promise<JwtPayload | null> {
    if (!rawToken.startsWith(API_KEY_PREFIX)) {
      return null;
    }

    const key = await this.prisma.organizationApiKey.findUnique({
      where: { keyHash: hashToken(rawToken) },
      include: {
        createdBy: {
          select: { id: true, email: true },
        },
      },
    });

    if (!key || key.revokedAt) {
      return null;
    }

    if (key.expiresAt && key.expiresAt.getTime() <= Date.now()) {
      return null;
    }

    void this.prisma.organizationApiKey
      .update({
        where: { id: key.id },
        data: { lastUsedAt: new Date() },
      })
      .catch(() => undefined);

    return {
      sub: key.createdById ?? `api-key:${key.id}`,
      email: key.createdBy?.email ?? `api-key:${key.id}@keys.local`,
      orgId: key.organizationId,
      apiKeyId: key.id,
      permissions: key.scopes,
    };
  }

  private resolveScopes(
    requested: string[] | undefined,
    creatorPermissions: readonly Permission[],
  ): Permission[] {
    const scopes = requested?.length
      ? requested
      : [...DEFAULT_API_KEY_SCOPES];

    if (!this.permissions.isValidPermissionList(scopes)) {
      throw ApiKeyErrors.invalidScopes();
    }

    const allowed = new Set(creatorPermissions);
    if (!scopes.every((scope) => allowed.has(scope))) {
      throw ApiKeyErrors.invalidScopes();
    }

    return scopes;
  }

  private generateSecret(): string {
    return `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  }

  private status(key: OrganizationApiKey): OrganizationApiKeyStatus {
    if (key.revokedAt) return "revoked";
    if (key.expiresAt && key.expiresAt.getTime() <= Date.now()) return "expired";
    return "active";
  }

  private toView(key: OrganizationApiKey): OrganizationApiKeyView {
    return {
      id: key.id,
      organizationId: key.organizationId,
      name: key.name,
      keyPrefix: key.keyPrefix,
      scopes: key.scopes,
      status: this.status(key),
      createdById: key.createdById,
      lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
      expiresAt: key.expiresAt?.toISOString() ?? null,
      createdAt: key.createdAt.toISOString(),
    };
  }
}
