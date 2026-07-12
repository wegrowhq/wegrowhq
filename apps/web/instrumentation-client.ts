import * as Sentry from "@sentry/nextjs";
import { resolveWebSentryOptions } from "./sentry.shared";

const config = resolveWebSentryOptions();

if (config.enabled && config.dsn) {
  Sentry.init({
    dsn: config.dsn,
    environment: config.environment,
    tracesSampleRate: config.tracesSampleRate,
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
