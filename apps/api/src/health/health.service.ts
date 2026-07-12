import { Injectable } from "@nestjs/common";
import type { HealthResponse } from "@wegrowhq/types";
import { CacheService, QueueService } from "@wegrowhq/infra";
import { PrismaService } from "../prisma/prisma.service";

type CheckStatus = HealthResponse["checks"][keyof HealthResponse["checks"]];

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly queue: QueueService,
  ) {}

  async getHealth(): Promise<HealthResponse> {
    const [database, cache, queue] = await Promise.all([
      this.runCheck(() => this.prisma.ping()),
      this.runCheck(() => this.cache.ping()),
      this.runCheck(() => this.queue.ping()),
    ]);

    const checks = { database, cache, queue };
    const status = Object.values(checks).every((value) => value === "ok")
      ? "ok"
      : "degraded";

    return {
      status,
      service: "wegrowhq-api",
      timestamp: new Date().toISOString(),
      checks,
    };
  }

  private async runCheck(check: () => Promise<boolean>): Promise<CheckStatus> {
    try {
      return (await check()) ? "ok" : "error";
    } catch {
      return "error";
    }
  }
}
