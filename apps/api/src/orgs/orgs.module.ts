import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { EmailModule } from "../email/email.module";
import { InvitesController } from "./invites.controller";
import { OrgsController } from "./orgs.controller";
import { OrgsService } from "./orgs.service";

@Module({
  imports: [EmailModule, AuditModule],
  controllers: [OrgsController, InvitesController],
  providers: [OrgsService],
  exports: [OrgsService],
})
export class OrgsModule {}
