import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

export const ORG_ID_HEADER = "x-org-id";

/** Reads org id from X-Org-Id header — org switcher will set this in Phase 2. */
export const OrgId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | undefined => {
    const request = context.switchToHttp().getRequest<Request>();
    const value = request.headers[ORG_ID_HEADER];
    return typeof value === "string" && value.trim().length > 0
      ? value.trim()
      : undefined;
  },
);
