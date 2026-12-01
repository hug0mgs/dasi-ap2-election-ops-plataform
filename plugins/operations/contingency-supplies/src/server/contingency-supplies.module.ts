import { Module } from "@nestjs/common";
import { ContingencySuppliesController } from "./contingency-supplies.controller";
import { ContingencySuppliesService } from "./contingency-supplies.service";

@Module({
  controllers: [ContingencySuppliesController],
  providers: [ContingencySuppliesService],
})
export class ContingencySuppliesModule {}
