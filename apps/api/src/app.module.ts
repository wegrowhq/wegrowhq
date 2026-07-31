import { Module } from "@nestjs/common";
import { InfraModule } from "@wegrowhq/infra";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { ApiKeysModule } from "./api-keys/api-keys.module";
import { AuditModule } from "./audit/audit.module";
import { AuthModule } from "./auth/auth.module";
import { ConfigModule } from "./config/config.module";
import { HealthModule } from "./health/health.module";
import { MetricsModule } from "./observability/metrics.module";
import { SentryObservabilityModule } from "./observability/sentry.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ProjectsModule } from "./projects/projects.module";
import { IssuesModule } from "./issues/issues.module";
import { RbacModule } from "./rbac/rbac.module";
import { OrgsModule } from "./orgs/orgs.module";

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    InfraModule.forRoot(),
    RbacModule,
    OrgsModule,
    ApiKeysModule,
    AuditModule,
    ProjectsModule,
    IssuesModule,
    AuthModule,
    SentryObservabilityModule,
    MetricsModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
