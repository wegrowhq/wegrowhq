import { MemoryCacheAdapter } from "./memory.adapter";

describe("MemoryCacheAdapter", () => {
  let cache: MemoryCacheAdapter;

  beforeEach(() => {
    cache = new MemoryCacheAdapter();
  });

  afterEach(async () => {
    await cache.disconnect();
  });

  it("stores and retrieves values", async () => {
    await cache.set("user:1", "ateeb");
    await expect(cache.get("user:1")).resolves.toBe("ateeb");
  });

  it("expires values after ttl", async () => {
    await cache.set("session:1", "token", 1);
    await expect(cache.get("session:1")).resolves.toBe("token");
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await expect(cache.get("session:1")).resolves.toBeNull();
  });

  it("deletes values", async () => {
    await cache.set("key", "value");
    await cache.del("key");
    await expect(cache.get("key")).resolves.toBeNull();
  });

  it("pings successfully", async () => {
    await expect(cache.ping()).resolves.toBe(true);
  });
});
