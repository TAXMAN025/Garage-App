import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseUnavailableFilter } from './common/database-unavailable.filter.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CustomerModule } from './modules/customer/customer.module.js';
import { MechanicModule } from './modules/mechanic/mechanic.module.js';
import { JobsModule } from './modules/jobs/jobs.module.js';
import { LocationModule } from './modules/location/location.module.js';
import { DispatchModule } from './modules/dispatch/dispatch.module.js';
import { MatchingModule } from './modules/matching/matching.module.js';
import { MeModule } from './modules/me/me.module.js';
import { PricingModule } from './modules/pricing/pricing.module.js';
import { StorageModule } from './modules/storage/storage.module.js';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    AuthModule,
    MeModule,
    CustomerModule,
    StorageModule,
    MechanicModule,
    AdminModule,
    PricingModule,
    JobsModule,
    LocationModule,
    MatchingModule,
    DispatchModule,
    SubscriptionsModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_FILTER, useClass: DatabaseUnavailableFilter }],
})
export class AppModule {}
