export type QueueProviderKind = "rabbitmq" | "memory";

export interface QueueJob<T = unknown> {
  name: string;
  payload: T;
}

export type QueueHandler<T = unknown> = (payload: T) => Promise<void>;

export interface QueueProvider {
  publish<T>(job: QueueJob<T>): Promise<void>;
  subscribe<T>(jobName: string, handler: QueueHandler<T>): Promise<void>;
  ping(): Promise<boolean>;
  disconnect(): Promise<void>;
}

export interface QueueProviderOptions {
  url?: string;
  exchange?: string;
}
