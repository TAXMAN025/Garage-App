import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import type {
  AdminSubscriptionRevenue,
  AdminSubscriptionRow,
  MechanicSubscription,
  Page,
  SubscriptionPurchaseResult,
} from '@garage/shared-types';
import {
  type AdminSubscriptionsQuery,
  adminSubscriptionsQuerySchema,
  type SubscriptionExtendInput,
  subscriptionExtendSchema,
  type SubscriptionPurchaseInput,
  subscriptionPurchaseSchema,
  type SubscriptionRefundInput,
  subscriptionRefundSchema,
} from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { SubscriptionsService } from './subscriptions.service.js';

/** The mechanic's own plan. Open in every KYC state: they buy before KYC. */
@Roles('mechanic')
@Controller('mechanic/subscription')
export class MechanicSubscriptionController {
  constructor(private readonly subs: SubscriptionsService) {}

  @Get()
  get(@CurrentUser() p: AuthPrincipal): Promise<MechanicSubscription> {
    return this.subs.view(p.sub);
  }

  @Post('purchase')
  @HttpCode(200)
  purchase(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(subscriptionPurchaseSchema)) body: SubscriptionPurchaseInput,
  ): Promise<SubscriptionPurchaseResult> {
    return this.subs.purchase(p.sub, body);
  }
}

const uuid = new ParseUUIDPipe();

/** Staff view of mechanic subscriptions; finance can extend and refund. */
@Controller('admin/subscriptions')
export class AdminSubscriptionsController {
  constructor(private readonly subs: SubscriptionsService) {}

  @Roles('ops', 'support', 'finance')
  @Get()
  list(
    @Query(new ZodPipe(adminSubscriptionsQuerySchema)) q: AdminSubscriptionsQuery,
  ): Promise<Page<AdminSubscriptionRow>> {
    return this.subs.adminList(q);
  }

  @Roles('ops', 'finance')
  @Get('revenue')
  revenue(): Promise<AdminSubscriptionRevenue> {
    return this.subs.revenue();
  }

  @Roles('finance')
  @Post(':id/extend')
  @HttpCode(200)
  extend(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(subscriptionExtendSchema)) body: SubscriptionExtendInput,
  ): Promise<AdminSubscriptionRow> {
    return this.subs.extend(p.sub, id, body);
  }

  @Roles('finance')
  @Post(':id/refund')
  @HttpCode(200)
  refund(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(subscriptionRefundSchema)) body: SubscriptionRefundInput,
  ): Promise<AdminSubscriptionRow> {
    return this.subs.refund(p.sub, id, body);
  }
}
