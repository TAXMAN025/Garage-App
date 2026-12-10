import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import type { MechanicAvailability } from '@garage/shared-types';
import {
  type AvailabilityInput,
  availabilitySchema,
  type DeviceRegisterInput,
  deviceRegisterSchema,
  type LocationFixInput,
  locationFixSchema,
} from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { AvailabilityService } from './availability.service.js';
import { PushService } from './push.service.js';

@Roles('mechanic')
@Controller('mechanic')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get('availability')
  get(@CurrentUser() p: AuthPrincipal): Promise<MechanicAvailability> {
    return this.availability.status(p.sub);
  }

  /** Go online (KYC approved, account active) or offline (stops location sharing). */
  @Put('availability')
  set(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(availabilitySchema)) body: AvailabilityInput,
  ): Promise<MechanicAvailability> {
    return this.availability.setAvailability(p.sub, body);
  }

  /** HTTP fallback for the socket mechanic:location stream. 409 not_online when offline. */
  @Post('location')
  @HttpCode(204)
  async location(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(locationFixSchema)) body: LocationFixInput,
  ): Promise<void> {
    await this.availability.updateLocationOrThrow(p.sub, body);
  }
}

/** FCM tokens for this device (offer pushes for mechanics; job updates for customers later). */
@Roles('customer', 'mechanic')
@Controller('me/devices')
export class DevicesController {
  constructor(private readonly push: PushService) {}

  @Post()
  @HttpCode(204)
  async register(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(deviceRegisterSchema)) body: DeviceRegisterInput,
  ): Promise<void> {
    await this.push.registerDevice(p.sub, body);
  }

  @Delete(':token')
  @HttpCode(204)
  async remove(@CurrentUser() p: AuthPrincipal, @Param('token') token: string): Promise<void> {
    await this.push.removeDevice(p.sub, token);
  }
}
