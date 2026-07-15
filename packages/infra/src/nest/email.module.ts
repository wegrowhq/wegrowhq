import {
  DynamicModule,
  Global,
  Inject,
  Injectable,
  Module,
} from "@nestjs/common";
import { createEmailProvider } from "../email/create-email-provider";
import type {
  EmailMessage,
  EmailProvider,
  EmailProviderKind,
  EmailProviderOptions,
} from "../email/email-provider.interface";
import { EMAIL_PROVIDER } from "../email/email.tokens";

export interface EmailModuleOptions extends EmailProviderOptions {
  provider?: EmailProviderKind;
}

@Injectable()
export class EmailService implements EmailProvider {
  constructor(@Inject(EMAIL_PROVIDER) private readonly provider: EmailProvider) {}

  send(message: EmailMessage) {
    return this.provider.send(message);
  }
}

@Global()
@Module({})
export class EmailModule {
  static forRoot(options: EmailModuleOptions = {}): DynamicModule {
    return {
      module: EmailModule,
      providers: [
        {
          provide: EMAIL_PROVIDER,
          useFactory: () =>
            createEmailProvider(
              options.provider ??
                (process.env.EMAIL_PROVIDER as EmailProviderKind) ??
                "console",
              {
                apiKey: options.apiKey ?? process.env.RESEND_API_KEY,
                from: options.from ?? process.env.EMAIL_FROM,
                fromName: options.fromName ?? process.env.EMAIL_FROM_NAME,
              },
            ),
        },
        EmailService,
      ],
      exports: [EMAIL_PROVIDER, EmailService],
    };
  }
}
