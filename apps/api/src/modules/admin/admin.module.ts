import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminCatalogueService } from './admin-catalogue.service.js';
import { AdminController } from './admin.controller.js';
import { AdminPeopleService } from './admin-people.service.js';
import { AuditService } from './audit.service.js';

@Module({
  imports: [AuthModule],
  controllers: [AdminController],
  providers: [AuditService, AdminPeopleService, AdminCatalogueService],
})
export class AdminModule {}
