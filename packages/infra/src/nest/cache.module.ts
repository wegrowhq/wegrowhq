import {
  DynamicModule,
  Global,
  Inject,
  Injectable,
  Module,
  OnModuleDestroy,
} from "@nestjs/common";
import type { CacheProviderKind, CacheStore } from "../cache/cache-store.interface";
import { createCacheStore } from "../cache/create-cache-store";
import { CACHE_STORE } from "../cache/cache.tokens";

export interface CacheModuleOptions {
  provider?: CacheProviderKind;
  url?: string;
}

@Injectable()
export class CacheService implements CacheStore, OnModuleDestroy {
  constructor(@Inject(CACHE_STORE) private readonly store: CacheStore) {}

  get(key: string) {
    return this.store.get(key);
  }

  set(key: string, value: string, ttlSeconds?: number) {
    return this.store.set(key, value, ttlSeconds);
  }

  del(key: string) {
    return this.store.del(key);
  }

  ping() {
    return this.store.ping();
  }

  disconnect() {
    return this.store.disconnect();
  }

  onModuleDestroy() {
    return this.disconnect();
  }
}

@Global()
@Module({})
export class CacheModule {
  static forRoot(options: CacheModuleOptions = {}): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        {
          provide: CACHE_STORE,
          useFactory: () =>
            createCacheStore(
              options.provider ??
                (process.env.CACHE_PROVIDER as CacheProviderKind) ??
                "redis",
              { url: options.url ?? process.env.REDIS_URL },
            ),
        },
        CacheService,
      ],
      exports: [CACHE_STORE, CacheService],
    };
  }
}
