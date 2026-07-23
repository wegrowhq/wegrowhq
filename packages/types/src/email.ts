export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface PasswordResetEmailPayload {
  to: string;
  displayName: string;
  resetUrl: string;
}

export interface EmailVerificationEmailPayload {
  to: string;
  displayName: string;
  verifyUrl: string;
}

export interface OrganizationInviteEmailPayload {
  to: string;
  organizationName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
}
