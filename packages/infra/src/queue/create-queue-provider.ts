import type { QueueProviderKind } from "./queue-provider.interface";
import { MemoryQueueAdapter } from "./memory.adapter";
import { RabbitMqQueueAdapter } from "./rabbitmq.adapter";
import type { QueueProvider, QueueProviderOptions } from "./queue-provider.interface";

export function createQueueProvider(
  provider: QueueProviderKind = (process.env.QUEUE_PROVIDER as QueueProviderKind) ??
    "rabbitmq",
  options: QueueProviderOptions = {},
): QueueProvider {
  switch (provider) {
    case "rabbitmq":
      return new RabbitMqQueueAdapter(options);
    case "memory":
      return new MemoryQueueAdapter();
    default:
      throw new Error(`Unsupported QUEUE_PROVIDER: ${provider}`);
  }
}
