import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import type { Estimate, Service } from '@garage/shared-types';
import {
  type EstimateRequest,
  estimateRequestSchema,
  type ServicesQuery,
  servicesQuerySchema,
} from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { PricingService } from './pricing.service.js';

@Controller()
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  /** Bookable services where the customer is (zone lookup with ST_Covers). */
  @Roles('customer', 'mechanic')
  @Get('services')
  services(@Query(new ZodPipe(servicesQuerySchema)) q: ServicesQuery): Promise<Service[]> {
    return this.pricing.servicesNear(q);
  }

  @Roles('customer')
  @Post('customer/estimates')
  @HttpCode(200)
  estimate(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(estimateRequestSchema)) body: EstimateRequest,
  ): Promise<Estimate> {
    return this.pricing.estimate(p.sub, body);
  }
}
