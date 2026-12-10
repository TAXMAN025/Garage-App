import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import type { SavedAddress, Vehicle } from '@garage/shared-types';
import {
  type AddressCreateInput,
  addressCreateSchema,
  type AddressUpdateInput,
  addressUpdateSchema,
  type VehicleCreateInput,
  vehicleCreateSchema,
  type VehicleUpdateInput,
  vehicleUpdateSchema,
} from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { AddressesService } from './addresses.service.js';
import { VehiclesService } from './vehicles.service.js';

const id = new ParseUUIDPipe({ version: '7' });

/** A customer's own vehicles. Every query is scoped to the caller's id. */
@Roles('customer')
@Controller('customer/vehicles')
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @Get()
  list(@CurrentUser() p: AuthPrincipal): Promise<Vehicle[]> {
    return this.vehicles.list(p.sub);
  }

  @Post()
  create(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(vehicleCreateSchema)) body: VehicleCreateInput,
  ): Promise<Vehicle> {
    return this.vehicles.create(p.sub, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', id) vehicleId: string,
    @Body(new ZodPipe(vehicleUpdateSchema)) body: VehicleUpdateInput,
  ): Promise<Vehicle> {
    return this.vehicles.update(p.sub, vehicleId, body);
  }

  @Delete(':id')
  remove(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', id) vehicleId: string,
  ): Promise<{ id: string }> {
    return this.vehicles.remove(p.sub, vehicleId);
  }
}

/** A customer's saved addresses (map pin + text). */
@Roles('customer')
@Controller('customer/addresses')
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @Get()
  list(@CurrentUser() p: AuthPrincipal): Promise<SavedAddress[]> {
    return this.addresses.list(p.sub);
  }

  @Post()
  create(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(addressCreateSchema)) body: AddressCreateInput,
  ): Promise<SavedAddress> {
    return this.addresses.create(p.sub, body);
  }

  @Patch(':id')
  update(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', id) addressId: string,
    @Body(new ZodPipe(addressUpdateSchema)) body: AddressUpdateInput,
  ): Promise<SavedAddress> {
    return this.addresses.update(p.sub, addressId, body);
  }

  @Delete(':id')
  remove(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', id) addressId: string,
  ): Promise<{ id: string }> {
    return this.addresses.remove(p.sub, addressId);
  }
}
