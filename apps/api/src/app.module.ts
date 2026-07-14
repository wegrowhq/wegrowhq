import { Module } from "@nestjs/common";
import { InfraModule } from "@wegrowhq/infra";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AuthModule } from "./auth/auth.module";
import { ConfigModule } from "./config/config.module";
import { HealthModule } from "./health/health.module";
import { MetricsModule } from "./observability/metrics.module";
import { SentryObservabilityModule } from "./observability/sentry.module";
import { PrismaModule } from "./prisma/prisma.module";

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    InfraModule.forRoot(),
    AuthModule,
    SentryObservabilityModule,
    MetricsModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
