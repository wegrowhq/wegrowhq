import "./load-env";
import { initializeSentry } from "./observability/sentry";
import { initializeTelemetry } from "./observability/telemetry";

initializeSentry();
initializeTelemetry();

import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import cookieParser from "cookie-parser";
import { AppModule } from "./app.module";
import { getEnv } from "./config/env";

async function bootstrap() {
  getEnv();

  const app = await NestFactory.create(AppModule);
  const env = getEnv();

  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  console.log('CORS origin configured as:', env.WEB_ORIGIN);


  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
  });

  await app.listen(env.PORT);
}

void bootstrap();
