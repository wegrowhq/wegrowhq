/** Org-level roles — used when assigning members in Phase 2 */
export type Role =
  | "OWNER"
  | "ADMIN"
  | "PROJECT_MANAGER"
  | "DEVELOPER"
  | "QA_ENGINEER"
  | "VIEWER";

export interface NotificationPreferences {
  emailDigest?: boolean;
  issueAssigned?: boolean;
  mentions?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  timezone: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  /** False for OAuth-only accounts until a password is set. */
  hasPassword: boolean;
  notificationPreferences: NotificationPreferences;
  createdAt: string;
}

export interface AuthTokensResponse {
  accessToken: string;
  user: UserProfile;
}

/** Returned from login/OAuth when the account has 2FA enabled. */
export interface TwoFactorChallengeResponse {
  requiresTwoFactor: true;
  twoFactorToken: string;
}

export type LoginResponse = AuthTokensResponse | TwoFactorChallengeResponse;

export interface TwoFactorSetupResponse {
  secret: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
}

export interface TwoFactorEnableResponse {
  recoveryCodes: string[];
}

export interface VerifyTwoFactorLoginRequest {
  twoFactorToken: string;
  code: string;
}

export interface TwoFactorCodeRequest {
  code: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  displayName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface ResendVerificationRequest {
  email?: string;
}

export interface UpdateProfileRequest {
  displayName?: string;
  timezone?: string;
  avatarUrl?: string | null;
  notificationPreferences?: NotificationPreferences;
}

export interface ChangePasswordRequest {
  /** Required when the account already has a password. */
  currentPassword?: string;
  newPassword: string;
}
