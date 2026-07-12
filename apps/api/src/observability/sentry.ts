import * as Sentry from "@sentry/nestjs";

export interface SentryInitOptions {
  dsn?: string;
  environment?: string;
  nodeEnv?: string;
}

export function resolveSentryOptions(
  env: SentryInitOptions = {
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT,
    nodeEnv: process.env.NODE_ENV,
  },
) {
  const dsn = env.dsn?.trim();
  const nodeEnv = env.nodeEnv ?? "development";
  const enabled = Boolean(dsn) && nodeEnv !== "test";

  return {
    dsn,
    enabled,
    environment: env.environment ?? nodeEnv,
    tracesSampleRate: nodeEnv === "production" ? 0.1 : 1,
  };
}

export function initializeSentry(options?: SentryInitOptions): boolean {
  const config = resolveSentryOptions(options);

  if (!config.enabled || !config.dsn) {
    return false;
  }

  Sentry.init({
    dsn: config.dsn,
    environment: config.environment,
    tracesSampleRate: config.tracesSampleRate,
  });

  return true;
}

export function isSentryEnabled(options?: SentryInitOptions): boolean {
  return resolveSentryOptions(options).enabled;
}
