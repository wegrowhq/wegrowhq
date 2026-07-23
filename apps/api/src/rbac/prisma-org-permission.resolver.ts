import { Injectable } from "@nestjs/common";
import type { OrgPermissionContext, Role } from "@wegrowhq/types";
import { PrismaService } from "../prisma/prisma.service";
import type { OrgPermissionResolver } from "./org-permission-resolver.interface";

@Injectable()
export class PrismaOrgPermissionResolver implements OrgPermissionResolver {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(
    userId: string,
    orgId: string,
  ): Promise<OrgPermissionContext | null> {
    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: orgId,
          userId,
        },
      },
    });

    if (!membership) {
      return null;
    }

    return {
      orgId,
      userId,
      role: membership.role as Role,
    };
  }
}
