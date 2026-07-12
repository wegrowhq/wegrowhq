import type { Response } from "express";
import { metricsRegistry } from "./metrics.registry";
import { MetricsController } from "./metrics.controller";

describe("MetricsController", () => {
  let controller: MetricsController;

  beforeEach(() => {
    controller = new MetricsController();
  });

  it("returns prometheus metrics payload", async () => {
    const response = {
      headers: {} as Record<string, string>,
      set(name: string, value: string) {
        this.headers[name] = value;
      },
      send(body: string) {
        this.body = body;
      },
      body: "",
    } as Response & { body: string; headers: Record<string, string> };

    await controller.getMetrics(response);

    expect(response.headers["Content-Type"]).toBe(metricsRegistry.contentType);
    expect(response.body).toContain("wegrowhq_");
  });
});
