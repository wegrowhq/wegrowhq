import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from "@nestjs/common";
import { ProjectErrorCode, type ApiErrorBody } from "@wegrowhq/types";

function conflict(body: ApiErrorBody): ConflictException {
  return new ConflictException(body);
}

function notFound(body: ApiErrorBody): NotFoundException {
  return new NotFoundException(body);
}

function badRequest(body: ApiErrorBody): BadRequestException {
  return new BadRequestException(body);
}

export const ProjectErrors = {
  notFound: () =>
    notFound({
      code: ProjectErrorCode.NOT_FOUND,
      message: "Project not found",
    }),

  keyTaken: () =>
    conflict({
      code: ProjectErrorCode.KEY_TAKEN,
      message: "That project key is already taken in this organization",
    }),

  slugTaken: () =>
    conflict({
      code: ProjectErrorCode.SLUG_TAKEN,
      message: "That project slug is already taken in this organization",
    }),

  invalidKey: () =>
    badRequest({
      code: ProjectErrorCode.INVALID_KEY,
      message: "Key must be 2–10 characters, uppercase letters and numbers only",
    }),

  invalidSlug: () =>
    badRequest({
      code: ProjectErrorCode.INVALID_SLUG,
      message:
        "Slug must be 2–64 characters, lowercase letters, numbers, and hyphens",
    }),

  workspaceNotFound: () =>
    notFound({
      code: ProjectErrorCode.WORKSPACE_NOT_FOUND,
      message: "Workspace not found in this organization",
    }),

  structureItemNotFound: (kind: string) =>
    notFound({
      code: ProjectErrorCode.STRUCTURE_ITEM_NOT_FOUND,
      message: `${kind} not found`,
    }),

  componentNameTaken: () =>
    conflict({
      code: ProjectErrorCode.COMPONENT_NAME_TAKEN,
      message: "A component with that name already exists in this project",
    }),

  memberNotFound: () =>
    notFound({
      code: ProjectErrorCode.MEMBER_NOT_FOUND,
      message: "Project member not found",
    }),

  memberAlreadyExists: () =>
    conflict({
      code: ProjectErrorCode.MEMBER_ALREADY_EXISTS,
      message: "That user is already a member of this project",
    }),

  memberNotOrgMember: () =>
    badRequest({
      code: ProjectErrorCode.MEMBER_NOT_ORG_MEMBER,
      message: "User must be an organization member before joining a project",
    }),

  invalidMemberRole: () =>
    badRequest({
      code: ProjectErrorCode.INVALID_MEMBER_ROLE,
      message: "Invalid project member role",
    }),

  invalidPermissionOverrides: () =>
    badRequest({
      code: ProjectErrorCode.INVALID_PERMISSION_OVERRIDES,
      message: "One or more permission overrides are invalid",
    }),

  templateNotFound: () =>
    notFound({
      code: ProjectErrorCode.TEMPLATE_NOT_FOUND,
      message: "Project template not found",
    }),

  invalidSettings: (message: string) =>
    badRequest({
      code: ProjectErrorCode.INVALID_SETTINGS,
      message,
    }),
} as const;

export function getProjectErrorBody(error: unknown): ApiErrorBody | null {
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
