import { ConsoleEmailAdapter } from "./console.adapter";
import type {
  EmailProvider,
  EmailProviderKind,
  EmailProviderOptions,
} from "./email-provider.interface";
import { ResendEmailAdapter } from "./resend.adapter";

export function createEmailProvider(
  provider: EmailProviderKind = (process.env.EMAIL_PROVIDER as EmailProviderKind) ??
    "console",
  options: EmailProviderOptions = {},
): EmailProvider {
  switch (provider) {
    case "resend":
      return new ResendEmailAdapter({
        apiKey: options.apiKey ?? process.env.RESEND_API_KEY,
        from: options.from ?? process.env.EMAIL_FROM,
        fromName: options.fromName ?? process.env.EMAIL_FROM_NAME,
      });
    case "console":
      return new ConsoleEmailAdapter();
    case "none":
      return { send: async () => undefined };
    default:
      throw new Error(`Unsupported EMAIL_PROVIDER: ${provider}`);
  }
}
