import { createHash, randomBytes } from "node:crypto";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createRefreshToken(): string {
  return randomBytes(32).toString("base64url");
}

export function createPasswordResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export function createEmailVerificationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function createOrganizationInviteToken(): string {
  return randomBytes(32).toString("base64url");
}
