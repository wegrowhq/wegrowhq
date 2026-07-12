export interface WebSentryEnv {
  dsn?: string;
  environment?: string;
  nodeEnv?: string;
}

export function resolveWebSentryOptions(
  env: WebSentryEnv = {
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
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
