import {
  ConflictException,
  HttpException,
  UnauthorizedException,
} from "@nestjs/common";
import { AuthErrorCode, type ApiErrorBody } from "@wegrowhq/types";

function unauthorized(body: ApiErrorBody): UnauthorizedException {
  return new UnauthorizedException(body);
}

function conflict(body: ApiErrorBody): ConflictException {
  return new ConflictException(body);
}

/** Centralized auth error factories — single source for codes and user-safe messages. */
export const AuthErrors = {
  emailAlreadyExists: () =>
    conflict({
      code: AuthErrorCode.EMAIL_ALREADY_EXISTS,
      message: "An account with this email already exists",
    }),

  invalidCredentials: () =>
    unauthorized({
      code: AuthErrorCode.INVALID_CREDENTIALS,
      message: "Invalid email or password",
    }),

  invalidSession: () =>
    unauthorized({
      code: AuthErrorCode.INVALID_SESSION,
      message: "Invalid or expired session",
    }),

  invalidResetToken: () =>
    unauthorized({
      code: AuthErrorCode.INVALID_RESET_TOKEN,
      message: "Invalid or expired reset token",
    }),

  unauthorized: () =>
    unauthorized({
      code: AuthErrorCode.UNAUTHORIZED,
      message: "Unauthorized",
    }),
} as const;

export function getAuthErrorBody(error: unknown): ApiErrorBody | null {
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
