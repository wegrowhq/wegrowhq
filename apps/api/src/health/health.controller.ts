import { Controller, Get } from "@nestjs/common";
import type { HealthResponse } from "@wegrowhq/types";
import { Public } from "../auth/decorators/public.decorator";
import { HealthService } from "./health.service";

@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  getHealth(): Promise<HealthResponse> {
    return this.healthService.getHealth();
  }
}
