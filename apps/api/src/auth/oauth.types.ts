export type OAuthProvider = "google" | "github";

export interface OAuthProfile {
  provider: OAuthProvider;
  providerUserId: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  emailVerified: boolean;
}
