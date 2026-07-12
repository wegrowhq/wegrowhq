import type { HealthResponse } from "@wegrowhq/types";
import { HealthService } from "./health.service";
import { PrismaService } from "../prisma/prisma.service";
import type { CacheService, QueueService } from "@wegrowhq/infra";

describe("HealthService", () => {
  let service: HealthService;
  let prisma: Pick<PrismaService, "ping">;
  let cache: Pick<CacheService, "ping">;
  let queue: Pick<QueueService, "ping">;

  beforeEach(() => {
    prisma = { ping: jest.fn() };
    cache = { ping: jest.fn() };
    queue = { ping: jest.fn() };
    service = new HealthService(
      prisma as PrismaService,
      cache as CacheService,
      queue as QueueService,
    );
  });

  it("returns ok when all infrastructure checks pass", async () => {
    jest.mocked(prisma.ping).mockResolvedValue(true);
    jest.mocked(cache.ping).mockResolvedValue(true);
    jest.mocked(queue.ping).mockResolvedValue(true);

    const result: HealthResponse = await service.getHealth();

    expect(result.status).toBe("ok");
    expect(result.service).toBe("wegrowhq-api");
    expect(result.checks).toEqual({
      database: "ok",
      cache: "ok",
      queue: "ok",
    });
    expect(new Date(result.timestamp).toString()).not.toBe("Invalid Date");
  });

  it("returns degraded when any infrastructure check fails", async () => {
    jest.mocked(prisma.ping).mockResolvedValue(true);
    jest.mocked(cache.ping).mockRejectedValue(new Error("redis down"));
    jest.mocked(queue.ping).mockResolvedValue(true);

    const result = await service.getHealth();

    expect(result.status).toBe("degraded");
    expect(result.checks.cache).toBe("error");
    expect(result.checks.database).toBe("ok");
    expect(result.checks.queue).toBe("ok");
  });
});
