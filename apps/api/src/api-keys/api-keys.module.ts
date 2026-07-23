import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { OrgsModule } from "../orgs/orgs.module";
import { RbacModule } from "../rbac/rbac.module";
import { ApiKeysController } from "./api-keys.controller";
import { ApiKeysService } from "./api-keys.service";

@Module({
  imports: [OrgsModule, RbacModule, AuditModule],
  controllers: [ApiKeysController],
  providers: [ApiKeysService],
  exports: [ApiKeysService],
})
export class ApiKeysModule {}
