import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import { OrgErrorCode, type ApiErrorBody } from "@wegrowhq/types";

function notFound(body: ApiErrorBody): NotFoundException {
  return new NotFoundException(body);
}

function badRequest(body: ApiErrorBody): BadRequestException {
  return new BadRequestException(body);
}

export const ApiKeyErrors = {
  notFound: () =>
    notFound({
      code: OrgErrorCode.API_KEY_NOT_FOUND,
      message: "API key not found",
    }),

  revoked: () =>
    badRequest({
      code: OrgErrorCode.API_KEY_REVOKED,
      message: "This API key has been revoked",
    }),

  expired: () =>
    badRequest({
      code: OrgErrorCode.API_KEY_EXPIRED,
      message: "This API key has expired",
    }),

  invalidScopes: () =>
    badRequest({
      code: OrgErrorCode.INVALID_API_KEY_SCOPES,
      message:
        "One or more scopes are invalid or exceed your permissions in this organization",
    }),

  invalidExpiry: () =>
    badRequest({
      code: OrgErrorCode.INVALID_API_KEY_EXPIRY,
      message: "API key expiry must be a future date",
    }),
} as const;

export function getApiKeyErrorBody(error: unknown): ApiErrorBody | null {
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
