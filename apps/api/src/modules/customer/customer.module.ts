import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AddressesService } from './addresses.service.js';
import { AddressesController, VehiclesController } from './customer.controller.js';
import { VehiclesService } from './vehicles.service.js';

@Module({
  imports: [AuthModule],
  controllers: [VehiclesController, AddressesController],
  providers: [VehiclesService, AddressesService],
})
export class CustomerModule {}
