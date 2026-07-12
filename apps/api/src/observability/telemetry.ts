import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { ConsoleSpanExporter, SimpleSpanProcessor } from "@opentelemetry/sdk-trace-base";

let sdk: NodeSDK | undefined;

/**
 * Initializes OpenTelemetry when enabled via env.
 * Must run before other application imports (see main.ts).
 */
export function initializeTelemetry(): void {
  if (process.env.NODE_ENV === "test") return;
  if (process.env.OTEL_ENABLED !== "true") return;

  const exporter = process.env.OTEL_EXPORTER ?? "console";
  const serviceName = process.env.OTEL_SERVICE_NAME ?? "wegrowhq-api";

  let spanProcessor: SimpleSpanProcessor | undefined;

  if (exporter === "console") {
    spanProcessor = new SimpleSpanProcessor(new ConsoleSpanExporter());
  }

  if (exporter === "otlp") {
    spanProcessor = new SimpleSpanProcessor(
      new OTLPTraceExporter({
        url:
          process.env.OTEL_EXPORTER_OTLP_ENDPOINT ??
          "http://localhost:4318/v1/traces",
      }),
    );
  }

  if (!spanProcessor) {
    return;
  }

  sdk = new NodeSDK({
    serviceName,
    spanProcessor,
    instrumentations: [
      getNodeAutoInstrumentations({
        "@opentelemetry/instrumentation-fs": { enabled: false },
      }),
    ],
  });

  sdk.start();

  const shutdown = () => {
    void sdk?.shutdown();
  };

  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
