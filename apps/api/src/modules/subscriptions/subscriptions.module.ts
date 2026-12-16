import { Module } from '@nestjs/common';
import { CLOCK, systemClock } from '../../common/clock.js';
import { AuditService } from '../admin/audit.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { DispatchModule } from '../dispatch/dispatch.module.js';
import {
  AdminSubscriptionsController,
  MechanicSubscriptionController,
} from './subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions.service.js';

/** Mechanic subscriptions: buy / renew, expiry sweep, admin list, extend and refund. */
@Module({
  imports: [AuthModule, DispatchModule],
  controllers: [MechanicSubscriptionController, AdminSubscriptionsController],
  providers: [{ provide: CLOCK, useValue: systemClock }, AuditService, SubscriptionsService],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule {}
