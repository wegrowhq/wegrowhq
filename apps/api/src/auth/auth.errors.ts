import {
  BadRequestException,
  ConflictException,
  HttpException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { AuthErrorCode, type ApiErrorBody } from "@wegrowhq/types";

function unauthorized(body: ApiErrorBody): UnauthorizedException {
  return new UnauthorizedException(body);
}

function conflict(body: ApiErrorBody): ConflictException {
  return new ConflictException(body);
}

function badRequest(body: ApiErrorBody): BadRequestException {
  return new BadRequestException(body);
}

function unavailable(body: ApiErrorBody): ServiceUnavailableException {
  return new ServiceUnavailableException(body);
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

  oauthNotConfigured: (provider: string) =>
    unavailable({
      code: AuthErrorCode.OAUTH_NOT_CONFIGURED,
      message: `${provider} sign-in is not configured`,
    }),

  oauthEmailRequired: () =>
    badRequest({
      code: AuthErrorCode.OAUTH_EMAIL_REQUIRED,
      message: "Your OAuth account must provide a verified email address",
    }),

  invalidVerificationToken: () =>
    unauthorized({
      code: AuthErrorCode.INVALID_VERIFICATION_TOKEN,
      message: "Invalid or expired verification link",
    }),

  emailAlreadyVerified: () =>
    badRequest({
      code: AuthErrorCode.EMAIL_ALREADY_VERIFIED,
      message: "This email is already verified",
    }),

  invalidTwoFactorCode: () =>
    unauthorized({
      code: AuthErrorCode.INVALID_TWO_FACTOR_CODE,
      message: "Invalid authentication code",
    }),

  invalidTwoFactorChallenge: () =>
    unauthorized({
      code: AuthErrorCode.INVALID_TWO_FACTOR_CHALLENGE,
      message: "Two-factor challenge expired or invalid. Sign in again.",
    }),

  twoFactorAlreadyEnabled: () =>
    badRequest({
      code: AuthErrorCode.TWO_FACTOR_ALREADY_ENABLED,
      message: "Two-factor authentication is already enabled",
    }),

  twoFactorNotEnabled: () =>
    badRequest({
      code: AuthErrorCode.TWO_FACTOR_NOT_ENABLED,
      message: "Two-factor authentication is not enabled",
    }),

  twoFactorNotInitialized: () =>
    badRequest({
      code: AuthErrorCode.TWO_FACTOR_NOT_INITIALIZED,
      message: "Start two-factor setup before enabling it",
    }),

  currentPasswordRequired: () =>
    badRequest({
      code: AuthErrorCode.CURRENT_PASSWORD_REQUIRED,
      message: "Current password is required",
    }),

  invalidCurrentPassword: () =>
    unauthorized({
      code: AuthErrorCode.INVALID_CURRENT_PASSWORD,
      message: "Current password is incorrect",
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
