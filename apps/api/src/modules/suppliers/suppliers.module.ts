import { Module } from "@nestjs/common";
import { SuppliersService } from "./suppliers.service";
import { SuppliersController, SupplierAssignmentsController } from "./suppliers.controller";
import { SupplierAuthModule } from "../../supplier-auth/supplier-auth.module";

@Module({
  imports: [SupplierAuthModule],
  providers: [SuppliersService],
  controllers: [SuppliersController, SupplierAssignmentsController],
  exports: [SuppliersService],
})
export class SuppliersModule {}
