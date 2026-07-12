import { createCacheStore } from "./create-cache-store";
import { MemoryCacheAdapter } from "./memory.adapter";
import { RedisCacheAdapter } from "./redis.adapter";

describe("createCacheStore", () => {
  it("creates a memory adapter", () => {
    expect(createCacheStore("memory")).toBeInstanceOf(MemoryCacheAdapter);
  });

  it("creates a redis adapter", () => {
    expect(createCacheStore("redis", { url: "redis://localhost:6379" })).toBeInstanceOf(
      RedisCacheAdapter,
    );
  });

  it("throws for unsupported providers", () => {
    expect(() => createCacheStore("unknown" as "redis")).toThrow(
      "Unsupported CACHE_PROVIDER",
    );
  });
});
