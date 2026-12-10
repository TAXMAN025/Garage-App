import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type {
  AdminCustomerRow,
  AdminMe,
  AdminMechanicDetail,
  AdminMechanicRow,
  AdminPrice,
  AdminService,
  AdminRole,
  AdminSurcharge,
  AdminZone,
  Page,
} from '@garage/shared-types';
import {
  adminListQuerySchema,
  adminMechanicsQuerySchema,
  type KycDecisionInput,
  kycDecisionSchema,
  type PricesUpsertInput,
  pricesUpsertSchema,
  type ServiceCreateInput,
  serviceCreateSchema,
  type ServiceUpdateInput,
  serviceUpdateSchema,
  type SurchargeCreateInput,
  surchargeCreateSchema,
  type SurchargeUpdateInput,
  surchargeUpdateSchema,
  userStatusUpdateSchema,
  type ZoneCreateInput,
  zoneCreateSchema,
  type ZoneUpdateInput,
  zoneUpdateSchema,
} from '@garage/validation';
import { z } from 'zod';
import { ZodPipe } from '../../common/zod.pipe.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { AdminCatalogueService } from './admin-catalogue.service.js';
import { AdminPeopleService } from './admin-people.service.js';

const uuid = new ParseUUIDPipe();
type ListQuery = z.infer<typeof adminListQuerySchema>;
type MechanicsQuery = z.infer<typeof adminMechanicsQuerySchema>;

/**
 * Staff API. Roles mirror the admin sidebar (apps/admin/lib/roles.ts): super_admin passes every check;
 * ops runs KYC, catalogue and zones; support sees people and can block; finance edits pricing.
 */
@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: AdminPeopleService,
    private readonly catalogue: AdminCatalogueService,
  ) {}

  @Roles('admin')
  @Get('me')
  async me(@CurrentUser() p: AuthPrincipal): Promise<AdminMe> {
    const a = await this.prisma.adminUser.findUnique({ where: { id: p.sub } });
    if (!a) throw new NotFoundException();
    return { id: a.id, email: a.email, name: a.name, role: a.role as AdminRole };
  }

  // ── People ────────────────────────────────────────────────────────────────

  @Roles('ops', 'support')
  @Get('mechanics')
  mechanics(
    @Query(new ZodPipe(adminMechanicsQuerySchema)) q: MechanicsQuery,
  ): Promise<Page<AdminMechanicRow>> {
    return this.people.listMechanics(q);
  }

  @Roles('ops', 'support')
  @Get('mechanics/:id')
  mechanic(@Param('id', uuid) id: string): Promise<AdminMechanicDetail> {
    return this.people.mechanic(id);
  }

  @Roles('ops')
  @Post('mechanics/:id/kyc')
  decideKyc(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(kycDecisionSchema)) body: KycDecisionInput,
  ): Promise<AdminMechanicDetail> {
    return this.people.decideKyc(p.sub, id, body);
  }

  @Roles('ops', 'support')
  @Get('customers')
  customers(
    @Query(new ZodPipe(adminListQuerySchema)) q: ListQuery,
  ): Promise<Page<AdminCustomerRow>> {
    return this.people.listCustomers(q);
  }

  @Roles('ops', 'support')
  @Patch('users/:id/status')
  setStatus(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(userStatusUpdateSchema)) body: { status: 'active' | 'blocked' },
  ): Promise<{ id: string; status: string }> {
    return this.people.setUserStatus(p.sub, id, body.status);
  }

  // ── Catalogue ─────────────────────────────────────────────────────────────

  @Roles('ops', 'finance')
  @Get('services')
  services(): Promise<AdminService[]> {
    return this.catalogue.listServices();
  }

  @Roles('ops')
  @Post('services')
  createService(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(serviceCreateSchema)) body: ServiceCreateInput,
  ): Promise<AdminService> {
    return this.catalogue.createService(p.sub, body);
  }

  @Roles('ops')
  @Patch('services/:id')
  updateService(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(serviceUpdateSchema)) body: ServiceUpdateInput,
  ): Promise<AdminService> {
    return this.catalogue.updateService(p.sub, id, body);
  }

  @Roles('ops', 'finance')
  @Get('prices')
  prices(@Query('zoneId', uuid) zoneId: string): Promise<AdminPrice[]> {
    return this.catalogue.listPrices(zoneId);
  }

  @Roles('ops', 'finance')
  @Put('prices')
  upsertPrices(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(pricesUpsertSchema)) body: PricesUpsertInput,
  ): Promise<AdminPrice[]> {
    return this.catalogue.upsertPrices(p.sub, body);
  }

  @Roles('ops', 'finance')
  @Get('surcharges')
  surcharges(): Promise<AdminSurcharge[]> {
    return this.catalogue.listSurcharges();
  }

  @Roles('ops', 'finance')
  @Post('surcharges')
  createSurcharge(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(surchargeCreateSchema)) body: SurchargeCreateInput,
  ): Promise<AdminSurcharge> {
    return this.catalogue.createSurcharge(p.sub, body);
  }

  @Roles('ops', 'finance')
  @Patch('surcharges/:id')
  updateSurcharge(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(surchargeUpdateSchema)) body: SurchargeUpdateInput,
  ): Promise<AdminSurcharge> {
    return this.catalogue.updateSurcharge(p.sub, id, body);
  }

  @Roles('ops', 'finance')
  @Delete('surcharges/:id')
  deleteSurcharge(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
  ): Promise<{ id: string }> {
    return this.catalogue.deleteSurcharge(p.sub, id);
  }

  @Roles('ops', 'finance')
  @Get('zones')
  zones(): Promise<AdminZone[]> {
    return this.catalogue.listZones();
  }

  @Roles('ops')
  @Post('zones')
  createZone(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(zoneCreateSchema)) body: ZoneCreateInput,
  ): Promise<AdminZone> {
    return this.catalogue.createZone(p.sub, body);
  }

  @Roles('ops')
  @Patch('zones/:id')
  updateZone(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(zoneUpdateSchema)) body: ZoneUpdateInput,
  ): Promise<AdminZone> {
    return this.catalogue.updateZone(p.sub, id, body);
  }
}
