import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CustomerModule } from './modules/customer/customer.module.js';
import { MechanicModule } from './modules/mechanic/mechanic.module.js';
import { MeModule } from './modules/me/me.module.js';
import { StorageModule } from './modules/storage/storage.module.js';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    AuthModule,
    MeModule,
    CustomerModule,
    StorageModule,
    MechanicModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
