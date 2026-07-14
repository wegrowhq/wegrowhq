export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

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
