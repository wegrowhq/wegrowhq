import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import type { EmailMessage } from "@wegrowhq/types";
import { EmailService, QueueService } from "@wegrowhq/infra";
import { EMAIL_SEND_JOB } from "./email.constants";

@Injectable()
export class EmailWorkerService implements OnModuleInit {
  private readonly logger = new Logger(EmailWorkerService.name);

  constructor(
    private readonly queue: QueueService,
    private readonly email: EmailService,
  ) {}

  async onModuleInit() {
    await this.queue.subscribe<EmailMessage>(EMAIL_SEND_JOB, async (message) => {
      try {
        await this.email.send(message);
      } catch (error) {
        this.logger.error(
          `Queued email send failed for "${message.subject}" to ${message.to}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    });
  }
}
