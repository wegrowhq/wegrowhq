import type { QueueHandler, QueueJob, QueueProvider } from "./queue-provider.interface";

export class MemoryQueueAdapter implements QueueProvider {
  private readonly handlers = new Map<string, QueueHandler[]>();

  async publish<T>(job: QueueJob<T>): Promise<void> {
    const handlers = this.handlers.get(job.name) ?? [];
    await Promise.all(handlers.map((handler) => handler(job.payload)));
  }

  async subscribe<T>(jobName: string, handler: QueueHandler<T>): Promise<void> {
    const existing = this.handlers.get(jobName) ?? [];
    existing.push(handler as QueueHandler);
    this.handlers.set(jobName, existing);
  }

  async ping(): Promise<boolean> {
    return true;
  }

  async disconnect(): Promise<void> {
    this.handlers.clear();
  }
}
