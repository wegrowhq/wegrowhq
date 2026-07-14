import { DynamicModule, Module } from "@nestjs/common";
import { CacheModule, type CacheModuleOptions } from "./cache.module";
import { EmailModule, type EmailModuleOptions } from "./email.module";
import { QueueModule, type QueueModuleOptions } from "./queue.module";

export interface InfraModuleOptions {
  cache?: CacheModuleOptions;
  queue?: QueueModuleOptions;
  email?: EmailModuleOptions;
}

@Module({})
export class InfraModule {
  static forRoot(options: InfraModuleOptions = {}): DynamicModule {
    return {
      module: InfraModule,
      imports: [
        CacheModule.forRoot(options.cache),
        QueueModule.forRoot(options.queue),
        EmailModule.forRoot(options.email),
      ],
      exports: [CacheModule, QueueModule, EmailModule],
    };
  }
}
