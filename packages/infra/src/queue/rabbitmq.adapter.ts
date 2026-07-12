import type { Channel, ChannelModel, ConsumeMessage } from "amqplib";
import amqp from "amqplib";
import type {
  QueueJob,
  QueueHandler,
  QueueProvider,
  QueueProviderOptions,
} from "./queue-provider.interface";

const DEFAULT_EXCHANGE = "wegrowhq.jobs";

export class RabbitMqQueueAdapter implements QueueProvider {
  private connection: ChannelModel | null = null;
  private channel: Channel | null = null;
  private readonly exchange: string;

  constructor(private readonly options: QueueProviderOptions = {}) {
    this.exchange = options.exchange ?? DEFAULT_EXCHANGE;
  }

  private get url(): string {
    return this.options.url ?? process.env.RABBITMQ_URL ?? "amqp://localhost:5672";
  }

  private async ensureConnected() {
    if (this.channel) return;

    this.connection = await amqp.connect(this.url);
    this.channel = await this.connection.createChannel();
    await this.channel.assertExchange(this.exchange, "topic", { durable: true });
  }

  private queueName(jobName: string): string {
    return `wegrowhq.queue.${jobName}`;
  }

  async publish<T>(job: QueueJob<T>): Promise<void> {
    await this.ensureConnected();
    const queue = this.queueName(job.name);
    await this.channel!.assertQueue(queue, { durable: true });
    await this.channel!.bindQueue(queue, this.exchange, job.name);
    this.channel!.publish(
      this.exchange,
      job.name,
      Buffer.from(JSON.stringify(job.payload)),
      { persistent: true, contentType: "application/json" },
    );
  }

  async subscribe<T>(jobName: string, handler: QueueHandler<T>): Promise<void> {
    await this.ensureConnected();
    const queue = this.queueName(jobName);
    await this.channel!.assertQueue(queue, { durable: true });
    await this.channel!.bindQueue(queue, this.exchange, jobName);
    await this.channel!.consume(queue, (message: ConsumeMessage | null) => {
      if (!message || !this.channel) return;
      void (async () => {
        try {
          const payload = JSON.parse(message.content.toString()) as T;
          await handler(payload);
          this.channel!.ack(message);
        } catch {
          this.channel!.nack(message, false, false);
        }
      })();
    });
  }

  async ping(): Promise<boolean> {
    await this.ensureConnected();
    const probeQueue = "wegrowhq.health.probe";
    await this.channel!.assertQueue(probeQueue, {
      durable: false,
      autoDelete: true,
    });
    return true;
  }

  async disconnect(): Promise<void> {
    await this.channel?.close();
    await this.connection?.close();
    this.channel = null;
    this.connection = null;
  }
}
