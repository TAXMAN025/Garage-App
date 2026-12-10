import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { KycService } from './kyc.service.js';
import { CatalogueController, MechanicController } from './mechanic.controller.js';

@Module({
  imports: [AuthModule],
  controllers: [CatalogueController, MechanicController],
  providers: [KycService],
})
export class MechanicModule {}
