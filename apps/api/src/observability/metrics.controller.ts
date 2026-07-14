import { Controller, Get, Header, Res } from "@nestjs/common";
import type { Response } from "express";
import { Public } from "../auth/decorators/public.decorator";
import { metricsRegistry } from "./metrics.registry";

@Controller("metrics")
export class MetricsController {
  @Public()
  @Get()
  @Header("Cache-Control", "no-store")
  async getMetrics(@Res() response: Response) {
    response.set("Content-Type", metricsRegistry.contentType);
    response.send(await metricsRegistry.metrics());
  }
}
