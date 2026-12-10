import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AdminPrice,
  AdminService,
  AdminSurcharge,
  AdminZone,
  IssueQuestion,
  SurchargeType,
} from '@garage/shared-types';
import type {
  PricesUpsertInput,
  ServiceCreateInput,
  ServiceUpdateInput,
  SurchargeCreateInput,
  SurchargeUpdateInput,
  ZoneCreateInput,
  ZoneUpdateInput,
} from '@garage/validation';
import { getZone, insertZone, isValidBoundary, listZones, updateZone } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma, type Surcharge } from '../../generated/prisma/client.js';
import { vehicleTypeToDb } from '../customer/vehicles.service.js';
import { AuditService } from './audit.service.js';

const VT = { two_w: '2W', four_w: '4W', commercial: 'commercial' } as const;

/** "HH:MM" ↔ Postgres time (Prisma maps @db.Time to a Date on 1970-01-01 UTC). */
const toTime = (hhmm: string | null | undefined): Date | null | undefined =>
  hhmm === undefined ? undefined : hhmm === null ? null : new Date(`1970-01-01T${hhmm}:00.000Z`);
const fromTime = (d: Date | null): string | null => (d ? d.toISOString().slice(11, 16) : null);

const toSurcharge = (s: Surcharge): AdminSurcharge => ({
  id: s.id,
  zoneId: s.zoneId,
  type: s.type as SurchargeType,
  amount: s.amount === null ? null : Number(s.amount),
  percent: s.percent === null ? null : Number(s.percent),
  startsAt: fromTime(s.startsAt),
  endsAt: fromTime(s.endsAt),
  isActive: s.isActive !== false,
});

const serviceInclude = {
  needsEquipment: true,
  requiredSkills: { include: { skill: true } },
} satisfies Prisma.ServiceInclude;

@Injectable()
export class AdminCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ── Services ──────────────────────────────────────────────────────────────

  private toService(s: Prisma.ServiceGetPayload<{ include: typeof serviceInclude }>): AdminService {
    return {
      id: s.id,
      code: s.code,
      name: s.name,
      description: s.description,
      isActive: s.isActive !== false,
      sortOrder: s.sortOrder,
      needsEquipment: s.needsEquipment
        ? { id: s.needsEquipment.id, code: s.needsEquipment.code, name: s.needsEquipment.name }
        : null,
      requiredSkills: s.requiredSkills.map((r) => ({
        id: r.skill.id,
        code: r.skill.code,
        name: r.skill.name,
      })),
      issueQuestions: (Array.isArray(s.issueQuestions)
        ? s.issueQuestions
        : []) as unknown as IssueQuestion[],
    };
  }

  async listServices(): Promise<AdminService[]> {
    const rows = await this.prisma.service.findMany({
      include: serviceInclude,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map((s) => this.toService(s));
  }

  async createService(adminId: string, input: ServiceCreateInput): Promise<AdminService> {
    try {
      const id = await this.prisma.$transaction(async (tx) => {
        const s = await tx.service.create({
          data: {
            code: input.code,
            name: input.name,
            description: input.description,
            isActive: input.isActive,
            sortOrder: input.sortOrder,
            needsEquipmentId: input.needsEquipmentId,
            issueQuestions: input.issueQuestions,
            requiredSkills: { create: input.skillIds.map((skillId) => ({ skillId })) },
          },
        });
        await this.audit.record(tx, {
          adminId,
          action: 'service.create',
          entity: 'service',
          entityId: s.id,
          after: input,
        });
        return s.id;
      });
      return this.toService(
        await this.prisma.service.findUniqueOrThrow({ where: { id }, include: serviceInclude }),
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('A service with this code exists');
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003')
        throw new BadRequestException('Unknown skill or equipment');
      throw e;
    }
  }

  async updateService(
    adminId: string,
    id: string,
    input: ServiceUpdateInput,
  ): Promise<AdminService> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.service.findUnique({ where: { id }, include: serviceInclude });
      if (!before) throw new NotFoundException('Service not found');
      const { skillIds, ...fields } = input;
      await tx.service.update({ where: { id }, data: fields });
      if (skillIds) {
        await tx.serviceRequiredSkill.deleteMany({ where: { serviceId: id } });
        await tx.serviceRequiredSkill.createMany({
          data: skillIds.map((skillId) => ({ serviceId: id, skillId })),
        });
      }
      await this.audit.record(tx, {
        adminId,
        action: 'service.update',
        entity: 'service',
        entityId: id,
        before: this.toService(before),
        after: input,
      });
    });
    return this.toService(
      await this.prisma.service.findUniqueOrThrow({ where: { id }, include: serviceInclude }),
    );
  }

  // ── Prices ────────────────────────────────────────────────────────────────

  async listPrices(zoneId: string): Promise<AdminPrice[]> {
    const rows = await this.prisma.servicePrice.findMany({
      where: { zoneId },
      include: { service: { select: { name: true, sortOrder: true } } },
      orderBy: [{ service: { sortOrder: 'asc' } }, { vehicleType: 'asc' }],
    });
    return rows.map((p) => ({
      id: p.id,
      serviceId: p.serviceId,
      serviceName: p.service.name,
      zoneId: p.zoneId,
      vehicleType: VT[p.vehicleType],
      visitFee: Number(p.visitFee),
      labourMin: Number(p.labourMin),
      labourMax: Number(p.labourMax),
      perKmFee: Number(p.perKmFee ?? 0),
      commissionPct: Number(p.commissionPct),
    }));
  }

  /** Upsert many prices at once (the Pricing page's Save). Open jobs keep their price snapshot. */
  async upsertPrices(adminId: string, rows: PricesUpsertInput): Promise<AdminPrice[]> {
    const zoneIds = [...new Set(rows.map((r) => r.zoneId))];
    await this.prisma.$transaction(async (tx) => {
      for (const r of rows) {
        const key = {
          serviceId: r.serviceId,
          zoneId: r.zoneId,
          vehicleType: vehicleTypeToDb(r.vehicleType),
        };
        const before = await tx.servicePrice.findUnique({
          where: { serviceId_zoneId_vehicleType: key },
        });
        const data = {
          visitFee: BigInt(r.visitFee),
          labourMin: BigInt(r.labourMin),
          labourMax: BigInt(r.labourMax),
          perKmFee: BigInt(r.perKmFee),
          commissionPct: r.commissionPct,
        };
        const after = await tx.servicePrice.upsert({
          where: { serviceId_zoneId_vehicleType: key },
          create: { ...key, ...data },
          update: data,
        });
        await this.audit.record(tx, {
          adminId,
          action: before ? 'price.update' : 'price.create',
          entity: 'service_price',
          entityId: after.id,
          before,
          after,
        });
      }
    });
    return zoneIds.length === 1 && zoneIds[0] ? this.listPrices(zoneIds[0]) : [];
  }

  // ── Surcharges ────────────────────────────────────────────────────────────

  async listSurcharges(): Promise<AdminSurcharge[]> {
    return (
      await this.prisma.surcharge.findMany({ orderBy: [{ type: 'asc' }, { createdAt: 'asc' }] })
    ).map(toSurcharge);
  }

  async createSurcharge(adminId: string, input: SurchargeCreateInput): Promise<AdminSurcharge> {
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.surcharge.create({
        data: {
          zoneId: input.zoneId,
          type: input.type,
          amount: input.amount === null ? null : BigInt(input.amount),
          percent: input.percent,
          startsAt: toTime(input.startsAt),
          endsAt: toTime(input.endsAt),
          isActive: input.isActive,
        },
      });
      await this.audit.record(tx, {
        adminId,
        action: 'surcharge.create',
        entity: 'surcharge',
        entityId: s.id,
        after: toSurcharge(s),
      });
      return toSurcharge(s);
    });
  }

  async updateSurcharge(
    adminId: string,
    id: string,
    input: SurchargeUpdateInput,
  ): Promise<AdminSurcharge> {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.surcharge.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Surcharge not found');
      const merged = { ...toSurcharge(before), ...input };
      if ((merged.amount === null) === (merged.percent === null))
        throw new BadRequestException('Set either a flat amount or a percent');
      if (merged.type === 'night' && (!merged.startsAt || !merged.endsAt))
        throw new BadRequestException('A night surcharge needs a time window');
      const s = await tx.surcharge.update({
        where: { id },
        data: {
          ...(input.zoneId !== undefined ? { zoneId: input.zoneId } : {}),
          ...(input.type ? { type: input.type } : {}),
          ...(input.amount !== undefined
            ? { amount: input.amount === null ? null : BigInt(input.amount) }
            : {}),
          ...(input.percent !== undefined ? { percent: input.percent } : {}),
          ...(input.startsAt !== undefined ? { startsAt: toTime(input.startsAt) } : {}),
          ...(input.endsAt !== undefined ? { endsAt: toTime(input.endsAt) } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
      await this.audit.record(tx, {
        adminId,
        action: 'surcharge.update',
        entity: 'surcharge',
        entityId: id,
        before: toSurcharge(before),
        after: toSurcharge(s),
      });
      return toSurcharge(s);
    });
  }

  async deleteSurcharge(adminId: string, id: string): Promise<{ id: string }> {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.surcharge.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Surcharge not found');
      await tx.surcharge.delete({ where: { id } });
      await this.audit.record(tx, {
        adminId,
        action: 'surcharge.delete',
        entity: 'surcharge',
        entityId: id,
        before: toSurcharge(before),
      });
      return { id };
    });
  }

  // ── Zones ─────────────────────────────────────────────────────────────────

  listZones(): Promise<AdminZone[]> {
    return listZones(this.prisma);
  }

  async createZone(adminId: string, input: ZoneCreateInput): Promise<AdminZone> {
    if (!(await isValidBoundary(this.prisma, input.boundary)))
      throw new BadRequestException('The zone outline crosses itself. Redraw it.');
    return this.prisma.$transaction(async (tx) => {
      const zone = await insertZone(tx, input);
      await this.audit.record(tx, {
        adminId,
        action: 'zone.create',
        entity: 'zone',
        entityId: zone.id,
        after: zone,
      });
      return zone;
    });
  }

  async updateZone(adminId: string, id: string, input: ZoneUpdateInput): Promise<AdminZone> {
    if (input.boundary && !(await isValidBoundary(this.prisma, input.boundary))) {
      throw new BadRequestException('The zone outline crosses itself. Redraw it.');
    }
    return this.prisma.$transaction(async (tx) => {
      const before = await getZone(tx, id);
      if (!before) throw new NotFoundException('Zone not found');
      const match = input.matchRadiusM ?? before.matchRadiusM;
      const max = input.maxRadiusM ?? before.maxRadiusM;
      if (max < match)
        throw new BadRequestException('Max radius must be at least the match radius');
      const zone = await updateZone(tx, id, input);
      if (!zone) throw new NotFoundException('Zone not found');
      await this.audit.record(tx, {
        adminId,
        action: 'zone.update',
        entity: 'zone',
        entityId: id,
        before,
        after: zone,
      });
      return zone;
    });
  }
}
