import { EmailDispatchService } from "./email-dispatch.service";
import type { AppEnv } from "../config/env";
import type { EmailMessage } from "@wegrowhq/types";

describe("EmailDispatchService", () => {
  const message: EmailMessage = {
    to: "user@example.com",
    subject: "Test",
    html: "<p>Test</p>",
    text: "Test",
  };

  const env: AppEnv = {
    NODE_ENV: "test",
    PORT: 4000,
    WEB_ORIGIN: "http://localhost:3000",
    API_ORIGIN: "http://localhost:4000",
    DATABASE_URL: "postgresql://test",
    JWT_ACCESS_SECRET: "test-secret-at-least-32-characters-long",
    JWT_ACCESS_TTL_SECONDS: 900,
    JWT_REFRESH_TTL_SECONDS: 604800,
    REFRESH_COOKIE_NAME: "wegrowhq_refresh",
    COOKIE_SECURE: false,
    CACHE_PROVIDER: "memory",
    QUEUE_PROVIDER: "memory",
    EMAIL_PROVIDER: "console",
    EMAIL_FROM: "noreply@wegrowhq.com",
    EMAIL_FROM_NAME: "WeGrowHQ",
    EMAIL_ENABLED: true,
    EMAIL_QUEUE_ENABLED: true,
  };

  let queue: { publish: jest.Mock };
  let email: { send: jest.Mock };
  let service: EmailDispatchService;

  beforeEach(() => {
    queue = { publish: jest.fn().mockResolvedValue(undefined) };
    email = { send: jest.fn().mockResolvedValue(undefined) };
    service = new EmailDispatchService(
      queue as never,
      email as never,
      env,
    );
  });

  it("publishes to the queue when queue delivery is enabled", async () => {
    await service.dispatch(message);

    expect(queue.publish).toHaveBeenCalledWith({
      name: "email.send",
      payload: message,
    });
    expect(email.send).not.toHaveBeenCalled();
  });

  it("falls back to direct send when queue publish fails", async () => {
    queue.publish.mockRejectedValue(new Error("rabbitmq down"));

    await service.dispatch(message);

    expect(email.send).toHaveBeenCalledWith(message);
  });

  it("never throws when direct send also fails", async () => {
    queue.publish.mockRejectedValue(new Error("rabbitmq down"));
    email.send.mockRejectedValue(new Error("resend down"));

    await expect(service.dispatch(message)).resolves.toBeUndefined();
  });

  it("skips delivery when email is disabled", async () => {
    const disabledService = new EmailDispatchService(
      queue as never,
      email as never,
      { ...env, EMAIL_ENABLED: false },
    );

    await disabledService.dispatch(message);

    expect(queue.publish).not.toHaveBeenCalled();
    expect(email.send).not.toHaveBeenCalled();
  });
});
