import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import { IssueErrorCode, type ApiErrorBody } from "@wegrowhq/types";

function conflict(body: ApiErrorBody): ConflictException {
  return new ConflictException(body);
}

function notFound(body: ApiErrorBody): NotFoundException {
  return new NotFoundException(body);
}

function badRequest(body: ApiErrorBody): BadRequestException {
  return new BadRequestException(body);
}

function forbidden(body: ApiErrorBody): ForbiddenException {
  return new ForbiddenException(body);
}

export const IssueErrors = {
  notFound: () =>
    notFound({
      code: IssueErrorCode.NOT_FOUND,
      message: "Issue not found",
    }),

  invalidStatus: () =>
    badRequest({
      code: IssueErrorCode.INVALID_STATUS,
      message: "Status is not part of this project's workflow",
    }),

  invalidType: () =>
    badRequest({
      code: IssueErrorCode.INVALID_TYPE,
      message: "Invalid issue type",
    }),

  invalidPriority: () =>
    badRequest({
      code: IssueErrorCode.INVALID_PRIORITY,
      message: "Invalid issue priority",
    }),

  invalidAssignee: () =>
    badRequest({
      code: IssueErrorCode.INVALID_ASSIGNEE,
      message: "Assignee must be an organization member",
    }),

  invalidLabel: () =>
    badRequest({
      code: IssueErrorCode.INVALID_LABEL,
      message: "One or more labels are invalid for this project",
    }),

  labelNotFound: () =>
    notFound({
      code: IssueErrorCode.LABEL_NOT_FOUND,
      message: "Label not found",
    }),

  labelNameTaken: () =>
    conflict({
      code: IssueErrorCode.LABEL_NAME_TAKEN,
      message: "A label with that name already exists in this project",
    }),

  invalidCustomFields: (message: string) =>
    badRequest({
      code: IssueErrorCode.INVALID_CUSTOM_FIELDS,
      message,
    }),

  structureRefNotFound: (kind: string) =>
    notFound({
      code: IssueErrorCode.STRUCTURE_REF_NOT_FOUND,
      message: `${kind} not found in this project`,
    }),

  commentNotFound: () =>
    notFound({
      code: IssueErrorCode.COMMENT_NOT_FOUND,
      message: "Comment not found",
    }),

  commentForbidden: () =>
    forbidden({
      code: IssueErrorCode.COMMENT_FORBIDDEN,
      message: "You can only edit or delete your own comments",
    }),

  invalidCommentBody: () =>
    badRequest({
      code: IssueErrorCode.INVALID_COMMENT_BODY,
      message: "Comment body must be 1–10,000 characters",
    }),

  invalidMentions: () =>
    badRequest({
      code: IssueErrorCode.INVALID_MENTIONS,
      message: "One or more mentioned users are not organization members",
    }),

  invalidParent: (message = "Invalid parent issue for subtask") =>
    badRequest({
      code: IssueErrorCode.INVALID_PARENT,
      message,
    }),

  dependencyNotFound: () =>
    notFound({
      code: IssueErrorCode.DEPENDENCY_NOT_FOUND,
      message: "Dependency not found",
    }),

  dependencyInvalid: (message = "Invalid issue dependency") =>
    badRequest({
      code: IssueErrorCode.DEPENDENCY_INVALID,
      message,
    }),

  dependencyExists: () =>
    conflict({
      code: IssueErrorCode.DEPENDENCY_EXISTS,
      message: "That dependency already exists",
    }),
} as const;

export function getIssueErrorBody(error: unknown): ApiErrorBody | null {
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
