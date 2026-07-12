import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { SentryGlobalFilter, SentryModule } from "@sentry/nestjs/setup";
import { isSentryEnabled } from "./sentry";

const sentryProviders = isSentryEnabled()
  ? [
      {
        provide: APP_FILTER,
        useClass: SentryGlobalFilter,
      },
    ]
  : [];

@Module({
  imports: [SentryModule.forRoot()],
  providers: [...sentryProviders],
})
export class SentryObservabilityModule {}
