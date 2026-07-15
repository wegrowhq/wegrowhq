import type { EmailMessage, EmailProvider } from "./email-provider.interface";

/** Logs emails to stdout — default for local dev and CI. */
export class ConsoleEmailAdapter implements EmailProvider {
  async send(message: EmailMessage): Promise<void> {
    console.warn("[email:console]", {
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}
