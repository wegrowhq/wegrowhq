export type EmailProviderKind = "resend" | "console" | "none";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailProviderOptions {
  apiKey?: string;
  from?: string;
  fromName?: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<void>;
}
