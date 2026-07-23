import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  buildEmailVerificationEmail,
  buildOrganizationInviteEmail,
  buildPasswordResetEmail,
} from "@wegrowhq/email";
import type {
  EmailMessage,
  EmailVerificationEmailPayload,
  OrganizationInviteEmailPayload,
  PasswordResetEmailPayload,
} from "@wegrowhq/types";
import { EmailService, QueueService } from "@wegrowhq/infra";
import { APP_ENV } from "../config/config.module";
import type { AppEnv } from "../config/env";
import { EMAIL_SEND_JOB } from "./email.constants";

@Injectable()
export class EmailDispatchService {
  private readonly logger = new Logger(EmailDispatchService.name);

  constructor(
    private readonly queue: QueueService,
    private readonly email: EmailService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  async sendPasswordReset(payload: PasswordResetEmailPayload): Promise<void> {
    const { subject, html, text } = buildPasswordResetEmail({
      ...payload,
      brand: this.brand(),
    });

    await this.dispatch({
      to: payload.to,
      subject,
      html,
      text,
    });
  }

  async sendEmailVerification(
    payload: EmailVerificationEmailPayload,
  ): Promise<void> {
    const { subject, html, text } = buildEmailVerificationEmail({
      ...payload,
      brand: this.brand(),
    });

    await this.dispatch({
      to: payload.to,
      subject,
      html,
      text,
    });
  }

  async sendOrganizationInvite(
    payload: OrganizationInviteEmailPayload,
  ): Promise<void> {
    const { subject, html, text } = buildOrganizationInviteEmail({
      ...payload,
      brand: this.brand(),
    });

    await this.dispatch({
      to: payload.to,
      subject,
      html,
      text,
    });
  }

  private brand() {
    return {
      appName: this.env.EMAIL_FROM_NAME,
      appUrl: this.env.WEB_ORIGIN,
      supportEmail: this.env.EMAIL_SUPPORT_ADDRESS,
    };
  }

  /** Queue-first delivery with direct-send fallback. Never throws. */
  async dispatch(message: EmailMessage): Promise<void> {
    if (!this.env.EMAIL_ENABLED) {
      this.logger.debug(`Email skipped (disabled): ${message.subject}`);
      return;
    }

    if (this.env.EMAIL_QUEUE_ENABLED) {
      try {
        await this.queue.publish({
          name: EMAIL_SEND_JOB,
          payload: message,
        });
        return;
      } catch (error) {
        this.logger.warn(
          `Queue publish failed for "${message.subject}", falling back to direct send`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }

    await this.sendDirect(message);
  }

  private async sendDirect(message: EmailMessage): Promise<void> {
    try {
      await this.email.send(message);
    } catch (error) {
      this.logger.error(
        `Direct email send failed for "${message.subject}" to ${message.to}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
