import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import { OrgErrorCode, type ApiErrorBody } from "@wegrowhq/types";

function conflict(body: ApiErrorBody): ConflictException {
  return new ConflictException(body);
}

function notFound(body: ApiErrorBody): NotFoundException {
  return new NotFoundException(body);
}

function forbidden(body: ApiErrorBody): ForbiddenException {
  return new ForbiddenException(body);
}

function badRequest(body: ApiErrorBody): BadRequestException {
  return new BadRequestException(body);
}

export const OrgErrors = {
  slugTaken: () =>
    conflict({
      code: OrgErrorCode.SLUG_TAKEN,
      message: "That organization slug is already taken",
    }),

  notFound: () =>
    notFound({
      code: OrgErrorCode.NOT_FOUND,
      message: "Organization not found",
    }),

  notAMember: () =>
    forbidden({
      code: OrgErrorCode.NOT_A_MEMBER,
      message: "You are not a member of this organization",
    }),

  invalidSlug: () =>
    badRequest({
      code: OrgErrorCode.INVALID_SLUG,
      message:
        "Slug must be 2–64 characters, lowercase letters, numbers, and hyphens",
    }),

  lastOwner: () =>
    badRequest({
      code: OrgErrorCode.LAST_OWNER,
      message: "Organizations must keep at least one owner",
    }),

  inviteNotFound: () =>
    notFound({
      code: OrgErrorCode.INVITE_NOT_FOUND,
      message: "Invitation not found",
    }),

  inviteExpired: () =>
    badRequest({
      code: OrgErrorCode.INVITE_EXPIRED,
      message: "This invitation has expired",
    }),

  inviteRevoked: () =>
    badRequest({
      code: OrgErrorCode.INVITE_REVOKED,
      message: "This invitation has been revoked",
    }),

  inviteAlreadyAccepted: () =>
    badRequest({
      code: OrgErrorCode.INVITE_ALREADY_ACCEPTED,
      message: "This invitation has already been accepted",
    }),

  inviteEmailMismatch: () =>
    forbidden({
      code: OrgErrorCode.INVITE_EMAIL_MISMATCH,
      message: "Sign in with the email address this invitation was sent to",
    }),

  alreadyAMember: () =>
    conflict({
      code: OrgErrorCode.ALREADY_A_MEMBER,
      message: "That user is already a member of this organization",
    }),

  invalidInviteRole: () =>
    badRequest({
      code: OrgErrorCode.INVALID_INVITE_ROLE,
      message: "Cannot invite someone as OWNER — transfer ownership instead",
    }),
} as const;

export function getOrgErrorBody(error: unknown): ApiErrorBody | null {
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
