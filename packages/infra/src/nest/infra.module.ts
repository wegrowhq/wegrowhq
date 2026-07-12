import { DynamicModule, Module } from "@nestjs/common";
import { CacheModule, type CacheModuleOptions } from "./cache.module";
import { QueueModule, type QueueModuleOptions } from "./queue.module";

export interface InfraModuleOptions {
  cache?: CacheModuleOptions;
  queue?: QueueModuleOptions;
}

@Module({})
export class InfraModule {
  static forRoot(options: InfraModuleOptions = {}): DynamicModule {
    return {
      module: InfraModule,
      imports: [
        CacheModule.forRoot(options.cache),
        QueueModule.forRoot(options.queue),
      ],
      exports: [CacheModule, QueueModule],
    };
  }
}
