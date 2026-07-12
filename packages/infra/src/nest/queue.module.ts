import {
  DynamicModule,
  Global,
  Inject,
  Injectable,
  Module,
  OnModuleDestroy,
} from "@nestjs/common";
import type {
  QueueJob,
  QueueProvider,
  QueueProviderKind,
} from "../queue/queue-provider.interface";
import { createQueueProvider } from "../queue/create-queue-provider";
import { QUEUE_PROVIDER } from "../queue/queue.tokens";

export interface QueueModuleOptions {
  provider?: QueueProviderKind;
  url?: string;
}

@Injectable()
export class QueueService implements QueueProvider, OnModuleDestroy {
  constructor(@Inject(QUEUE_PROVIDER) private readonly provider: QueueProvider) {}

  publish<T>(job: QueueJob<T>) {
    return this.provider.publish(job);
  }

  subscribe<T>(
    jobName: string,
    handler: (payload: T) => Promise<void>,
  ) {
    return this.provider.subscribe(jobName, handler);
  }

  ping() {
    return this.provider.ping();
  }

  disconnect() {
    return this.provider.disconnect();
  }

  onModuleDestroy() {
    return this.disconnect();
  }
}

@Global()
@Module({})
export class QueueModule {
  static forRoot(options: QueueModuleOptions = {}): DynamicModule {
    return {
      module: QueueModule,
      providers: [
        {
          provide: QUEUE_PROVIDER,
          useFactory: () =>
            createQueueProvider(
              options.provider ??
                (process.env.QUEUE_PROVIDER as QueueProviderKind) ??
                "rabbitmq",
              { url: options.url ?? process.env.RABBITMQ_URL },
            ),
        },
        QueueService,
      ],
      exports: [QUEUE_PROVIDER, QueueService],
    };
  }
}
