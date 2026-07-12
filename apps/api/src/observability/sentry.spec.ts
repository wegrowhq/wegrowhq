import { initializeSentry, isSentryEnabled, resolveSentryOptions } from "./sentry";

describe("sentry", () => {
  it("is disabled without a DSN", () => {
    expect(
      isSentryEnabled({ dsn: "", environment: "development", nodeEnv: "development" }),
    ).toBe(false);
  });

  it("is disabled in test environment", () => {
    expect(
      isSentryEnabled({
        dsn: "https://example@o0.ingest.sentry.io/0",
        environment: "test",
        nodeEnv: "test",
      }),
    ).toBe(false);
  });

  it("is enabled when DSN is configured outside test", () => {
    expect(
      isSentryEnabled({
        dsn: "https://example@o0.ingest.sentry.io/0",
        environment: "staging",
        nodeEnv: "production",
      }),
    ).toBe(true);
  });

  it("initializeSentry returns false when disabled", () => {
    expect(
      initializeSentry({ dsn: undefined, environment: "development", nodeEnv: "test" }),
    ).toBe(false);
  });

  it("uses lower trace sampling in production", () => {
    const config = resolveSentryOptions({
      dsn: "https://example@o0.ingest.sentry.io/0",
      environment: "production",
      nodeEnv: "production",
    });

    expect(config.tracesSampleRate).toBe(0.1);
  });
});
