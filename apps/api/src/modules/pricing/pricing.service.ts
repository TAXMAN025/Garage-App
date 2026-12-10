import { createHmac } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  Estimate,
  IssueQuestion,
  Service,
  ServiceCode,
  VehicleType,
} from '@garage/shared-types';
import type { EstimateRequest, ServicesQuery } from '@garage/validation';
import { errors, jwtVerify, SignJWT } from 'jose';
import { CLOCK, type Clock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { findZoneForPoint } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { vehicleTypeToDb } from '../customer/vehicles.service.js';
import { billableKm, estimate, type SurchargeInput, type SurchargeType } from './pricing.js';

export const SNAPSHOT_TTL_S = 30 * 60;
const AUDIENCE = 'garage-price-snapshot';

/** Services where the vehicle is taken somewhere (per-km on pickup → drop). */
const NEEDS_DROP: ServiceCode[] = ['towing'];

/** What a price snapshot vouches for; P2.1 copies it into jobs.price_snapshot. */
export interface PriceSnapshot {
  customerId: string;
  serviceId: string;
  zoneId: string;
  vehicleType: VehicleType;
  visitFee: number;
  labourMin: number;
  labourMax: number;
  distanceKm: number | null;
  perKmTotal: number;
  surcharges: { id: string; type: SurchargeType; min: number; max: number }[];
  totalMin: number;
  totalMax: number;
  commissionPct: number;
}

const fromTime = (d: Date | null) => (d ? d.toISOString().slice(11, 16) : null);

@Injectable()
export class PricingService {
  private readonly snapshotKey: Uint8Array;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ENV) env: Env,
  ) {
    // Own key, derived from a server secret with a purpose label, so snapshots can't be replayed as
    // access tokens or vice versa.
    this.snapshotKey = createHmac('sha256', env.JWT_REFRESH_SECRET)
      .update('price-snapshot/v1')
      .digest();
  }

  /** Active services in the zone containing the point, with "from ₹X" for the vehicle type. */
  async servicesNear(q: ServicesQuery): Promise<Service[]> {
    const zone = await findZoneForPoint(this.prisma, { lat: q.lat, lng: q.lng });
    if (!zone) return [];
    const rows = await this.prisma.service.findMany({
      where: { isActive: true, prices: { some: { zoneId: zone.id } } },
      include: {
        prices: {
          where: {
            zoneId: zone.id,
            ...(q.vehicleType ? { vehicleType: vehicleTypeToDb(q.vehicleType) } : {}),
          },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows
      .filter((s) => s.prices.length > 0)
      .map((s) => ({
        id: s.id,
        code: s.code as ServiceCode,
        name: s.name,
        description: s.description ?? '',
        fromPrice: Math.min(...s.prices.map((p) => Number(p.visitFee + p.labourMin))),
        issueQuestions: (Array.isArray(s.issueQuestions)
          ? s.issueQuestions
          : []) as unknown as IssueQuestion[],
        needsDropLocation: NEEDS_DROP.includes(s.code as ServiceCode),
      }));
  }

  async estimate(customerId: string, req: EstimateRequest): Promise<Estimate> {
    const zone = await findZoneForPoint(this.prisma, req.location);
    if (!zone)
      throw new UnprocessableEntityException({
        message: "Garage doesn't serve this location yet",
        code: 'outside_zone',
      });

    const service = await this.prisma.service.findFirst({
      where: { id: req.serviceId, isActive: true },
    });
    if (!service) throw new NotFoundException('Service not available');
    const price = await this.prisma.servicePrice.findUnique({
      where: {
        serviceId_zoneId_vehicleType: {
          serviceId: service.id,
          zoneId: zone.id,
          vehicleType: vehicleTypeToDb(req.vehicleType),
        },
      },
    });
    if (!price)
      throw new UnprocessableEntityException({
        message: `${service.name} isn't offered for this vehicle here yet`,
        code: 'no_price',
      });

    const needsDrop = NEEDS_DROP.includes(service.code as ServiceCode);
    if (needsDrop && !req.dropLocation)
      throw new BadRequestException('Add where the vehicle should be taken');

    const surcharges = await this.prisma.surcharge.findMany({
      where: { isActive: true, OR: [{ zoneId: null }, { zoneId: zone.id }] },
    });
    const at = new Date(this.clock.now());
    const result = estimate(
      {
        visitFee: Number(price.visitFee),
        labourMin: Number(price.labourMin),
        labourMax: Number(price.labourMax),
        perKmFee: Number(price.perKmFee ?? 0),
        commissionPct: Number(price.commissionPct),
      },
      surcharges.map((s): SurchargeInput => ({
        id: s.id,
        type: s.type as SurchargeType,
        amount: s.amount === null ? null : Number(s.amount),
        percent: s.percent === null ? null : Number(s.percent),
        startsAt: fromTime(s.startsAt),
        endsAt: fromTime(s.endsAt),
      })),
      {
        at,
        onHighway: req.onHighway,
        distanceKm:
          needsDrop && req.dropLocation ? billableKm(req.location, req.dropLocation) : null,
      },
    );

    const snapshot: PriceSnapshot = {
      customerId,
      serviceId: service.id,
      zoneId: zone.id,
      vehicleType: req.vehicleType,
      visitFee: result.visitFee,
      labourMin: result.labourMin,
      labourMax: result.labourMax,
      distanceKm: result.distanceKm,
      perKmTotal: result.perKmTotal,
      surcharges: result.surcharges.map(({ id, type, min, max }) => ({ id, type, min, max })),
      totalMin: result.totalMin,
      totalMax: result.totalMax,
      commissionPct: result.commissionPct,
    };
    const nowS = Math.floor(at.getTime() / 1000);
    const token = await new SignJWT({ snap: snapshot })
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience(AUDIENCE)
      .setSubject(customerId)
      .setIssuedAt(nowS)
      .setExpirationTime(nowS + SNAPSHOT_TTL_S)
      .sign(this.snapshotKey);

    return {
      id: token,
      priceSnapshotId: token,
      expiresAt: new Date((nowS + SNAPSHOT_TTL_S) * 1000).toISOString(),
      serviceId: service.id,
      zoneId: zone.id,
      vehicleType: req.vehicleType,
      visitFee: result.visitFee,
      labourMin: result.labourMin,
      labourMax: result.labourMax,
      distanceKm: result.distanceKm,
      perKmTotal: result.perKmTotal,
      surcharges: result.surcharges.map(({ type, label, min, max }) => ({ type, label, min, max })),
      totalMin: result.totalMin,
      totalMax: result.totalMax,
    };
  }

  /** Booking (P2.1): check a snapshot is genuine, unexpired and the caller's own. */
  async verifySnapshot(token: string, customerId: string): Promise<PriceSnapshot> {
    try {
      const { payload } = await jwtVerify(token, this.snapshotKey, {
        audience: AUDIENCE,
        subject: customerId,
        algorithms: ['HS256'],
        currentDate: new Date(this.clock.now()),
      });
      return payload.snap as PriceSnapshot;
    } catch (e) {
      if (e instanceof errors.JWTExpired)
        throw new BadRequestException({
          message: 'The price has expired. Check the estimate again.',
          code: 'estimate_expired',
        });
      throw new BadRequestException('Invalid price snapshot');
    }
  }
}
