import type { CacheProviderKind } from "./cache-store.interface";
import { MemoryCacheAdapter } from "./memory.adapter";
import { RedisCacheAdapter } from "./redis.adapter";
import type { CacheStore, CacheStoreOptions } from "./cache-store.interface";

export function createCacheStore(
  provider: CacheProviderKind = (process.env.CACHE_PROVIDER as CacheProviderKind) ??
    "redis",
  options: CacheStoreOptions = {},
): CacheStore {
  switch (provider) {
    case "redis":
      return new RedisCacheAdapter(options);
    case "memory":
      return new MemoryCacheAdapter();
    default:
      throw new Error(`Unsupported CACHE_PROVIDER: ${provider}`);
  }
}
