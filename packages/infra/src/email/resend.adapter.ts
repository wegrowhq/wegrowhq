import type {
  EmailMessage,
  EmailProvider,
  EmailProviderOptions,
} from "./email-provider.interface";

interface ResendErrorResponse {
  message?: string;
}

export class ResendEmailAdapter implements EmailProvider {
  private readonly from: string;

  constructor(private readonly options: EmailProviderOptions) {
    if (!options.apiKey) {
      throw new Error("RESEND_API_KEY is required for the resend email provider");
    }

    const address = options.from ?? "noreply@wegrowhq.com";
    const name = options.fromName ?? "WeGrowHQ";
    this.from = `${name} <${address}>`;
  }

  async send(message: EmailMessage): Promise<void> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.options.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as
        | ResendErrorResponse
        | null;
      throw new Error(
        body?.message ?? `Resend API failed with status ${response.status}`,
      );
    }
  }
}
