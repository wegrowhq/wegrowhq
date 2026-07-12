import { createQueueProvider } from "./create-queue-provider";
import { MemoryQueueAdapter } from "./memory.adapter";
import { RabbitMqQueueAdapter } from "./rabbitmq.adapter";

describe("createQueueProvider", () => {
  it("creates a memory adapter", () => {
    expect(createQueueProvider("memory")).toBeInstanceOf(MemoryQueueAdapter);
  });

  it("creates a rabbitmq adapter", () => {
    expect(
      createQueueProvider("rabbitmq", { url: "amqp://localhost:5672" }),
    ).toBeInstanceOf(RabbitMqQueueAdapter);
  });

  it("throws for unsupported providers", () => {
    expect(() => createQueueProvider("unknown" as "rabbitmq")).toThrow(
      "Unsupported QUEUE_PROVIDER",
    );
  });
});
