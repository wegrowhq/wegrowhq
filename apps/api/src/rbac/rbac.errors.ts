import {
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from "@nestjs/common";
import { RbacErrorCode, type ApiErrorBody } from "@wegrowhq/types";

function forbidden(body: ApiErrorBody): ForbiddenException {
  return new ForbiddenException(body);
}

function unauthorized(body: ApiErrorBody): UnauthorizedException {
  return new UnauthorizedException(body);
}

export const RbacErrors = {
  orgContextRequired: () =>
    forbidden({
      code: RbacErrorCode.ORG_CONTEXT_REQUIRED,
      message:
        "Organization context is required. Pass the X-Org-Id header once org membership is available.",
    }),

  insufficientPermissions: () =>
    forbidden({
      code: RbacErrorCode.INSUFFICIENT_PERMISSIONS,
      message: "You do not have permission to perform this action",
    }),

  unauthorized: () =>
    unauthorized({
      code: "AUTH_UNAUTHORIZED",
      message: "Unauthorized",
    }),
} as const;

export function getRbacErrorBody(error: unknown): ApiErrorBody | null {
  if (!(error instanceof HttpException)) {
    return null;
  }

  const response = error.getResponse();

  if (
    typeof response === "object" &&
    response !== null &&
    "code" in response &&
    "message" in response &&
    typeof response.code === "string" &&
    typeof response.message === "string"
  ) {
    return {
      code: response.code,
      message: response.message,
    };
  }

  return null;
}
