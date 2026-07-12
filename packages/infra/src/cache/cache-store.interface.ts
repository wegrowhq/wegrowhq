export type CacheProviderKind = "redis" | "memory";

export interface CacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  ping(): Promise<boolean>;
  disconnect(): Promise<void>;
}

export interface CacheStoreOptions {
  url?: string;
}
