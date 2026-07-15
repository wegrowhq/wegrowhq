import { Module } from "@nestjs/common";
import { EmailDispatchService } from "./email-dispatch.service";
import { EmailWorkerService } from "./email-worker.service";

@Module({
  providers: [EmailDispatchService, EmailWorkerService],
  exports: [EmailDispatchService],
})
export class EmailModule {}
