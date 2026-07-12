import { createClient, type RedisClientType } from "redis";
import type { CacheStore, CacheStoreOptions } from "./cache-store.interface";

export class RedisCacheAdapter implements CacheStore {
  private readonly client: RedisClientType;
  private connected = false;

  constructor(options: CacheStoreOptions = {}) {
    const url = options.url ?? process.env.REDIS_URL ?? "redis://localhost:6379";
    this.client = createClient({ url });
    this.client.on("error", (error) => {
      console.error("[RedisCacheAdapter]", error.message);
    });
  }

  private async ensureConnected() {
    if (!this.connected) {
      await this.client.connect();
      this.connected = true;
    }
  }

  async get(key: string): Promise<string | null> {
    await this.ensureConnected();
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    await this.ensureConnected();
    if (ttlSeconds !== undefined) {
      await this.client.set(key, value, { EX: ttlSeconds });
      return;
    }
    await this.client.set(key, value);
  }

  async del(key: string): Promise<void> {
    await this.ensureConnected();
    await this.client.del(key);
  }

  async ping(): Promise<boolean> {
    await this.ensureConnected();
    return (await this.client.ping()) === "PONG";
  }

  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.client.quit();
      this.connected = false;
    }
  }
}
