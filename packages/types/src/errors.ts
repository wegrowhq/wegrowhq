/** Stable API error codes — clients should branch on `code`, not `message`. */
export const AuthErrorCode = {
  EMAIL_ALREADY_EXISTS: "AUTH_EMAIL_ALREADY_EXISTS",
  INVALID_CREDENTIALS: "AUTH_INVALID_CREDENTIALS",
  INVALID_SESSION: "AUTH_INVALID_SESSION",
  INVALID_RESET_TOKEN: "AUTH_INVALID_RESET_TOKEN",
  OAUTH_NOT_CONFIGURED: "AUTH_OAUTH_NOT_CONFIGURED",
  OAUTH_EMAIL_REQUIRED: "AUTH_OAUTH_EMAIL_REQUIRED",
  INVALID_VERIFICATION_TOKEN: "AUTH_INVALID_VERIFICATION_TOKEN",
  EMAIL_ALREADY_VERIFIED: "AUTH_EMAIL_ALREADY_VERIFIED",
  UNAUTHORIZED: "AUTH_UNAUTHORIZED",
} as const;

export type AuthErrorCode =
  (typeof AuthErrorCode)[keyof typeof AuthErrorCode];

export interface ApiErrorBody {
  code: string;
  message: string;
}

export interface ApiErrorResponse {
  statusCode: number;
  /** Nest ValidationPipe returns string[]; auth errors use ApiErrorBody. */
  message: string | string[] | ApiErrorBody;
  error?: string;
}
