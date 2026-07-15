export type {
  CacheProviderKind,
  CacheStore,
  CacheStoreOptions,
} from "./cache/cache-store.interface";
export { CACHE_STORE } from "./cache/cache.tokens";
export { createCacheStore } from "./cache/create-cache-store";
export { MemoryCacheAdapter } from "./cache/memory.adapter";
export { RedisCacheAdapter } from "./cache/redis.adapter";

export type {
  QueueHandler,
  QueueJob,
  QueueProvider,
  QueueProviderKind,
  QueueProviderOptions,
} from "./queue/queue-provider.interface";
export { QUEUE_PROVIDER } from "./queue/queue.tokens";
export { createQueueProvider } from "./queue/create-queue-provider";
export { MemoryQueueAdapter } from "./queue/memory.adapter";
export { RabbitMqQueueAdapter } from "./queue/rabbitmq.adapter";

export type {
  EmailMessage,
  EmailProvider,
  EmailProviderKind,
  EmailProviderOptions,
} from "./email/email-provider.interface";
export { EMAIL_PROVIDER } from "./email/email.tokens";
export { createEmailProvider } from "./email/create-email-provider";
export { ConsoleEmailAdapter } from "./email/console.adapter";
export { ResendEmailAdapter } from "./email/resend.adapter";

export {
  CacheModule,
  CacheService,
  type CacheModuleOptions,
} from "./nest/cache.module";
export {
  EmailModule,
  EmailService,
  type EmailModuleOptions,
} from "./nest/email.module";
export { InfraModule, type InfraModuleOptions } from "./nest/infra.module";
export {
  QueueModule,
  QueueService,
  type QueueModuleOptions,
} from "./nest/queue.module";
