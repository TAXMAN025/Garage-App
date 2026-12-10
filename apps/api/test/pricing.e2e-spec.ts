/**
 * Services by location and estimates (P1.4) against the seeded Surat catalogue.
 */
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { PricingService } from '../src/modules/pricing/pricing.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';

const PHONES = ['+916000000701', '+916000000702'];
const ADAJAN = { lat: 21.1959, lng: 72.7933 };
const VARACHHA = { lat: 21.2049, lng: 72.8411 };
const MUMBAI = { lat: 19.076, lng: 72.8777 };

describe.skipIf(!process.env.DATABASE_URL)('services and estimates (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let pricing: PricingService;
  const auth: string[] = [];
  const ids: string[] = [];
  const surcharges: string[] = [];

  const cleanup = async () => {
    if (surcharges.length) await prisma.surcharge.deleteMany({ where: { id: { in: surcharges } } });
    const users = await prisma.user.findMany({
      where: { phone: { in: PHONES } },
      select: { id: true },
    });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
  };

  beforeAll(async () => {
    process.env.REDIS_URL = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('v1');
    await app.init();
    prisma = app.get(PrismaService);
    pricing = app.get(PricingService);
    await cleanup();
    for (const phone of PHONES) {
      const u = await prisma.user.create({
        data: { role: 'customer', phone, phoneVerifiedAt: new Date() },
      });
      ids.push(u.id);
      auth.push(
        `Bearer ${(await app.get(TokensService).issueForLogin({ typ: 'user', sub: u.id, role: 'customer' })).accessToken}`,
      );
    }
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const service = async (code: string) =>
    (await prisma.service.findUniqueOrThrow({ where: { code } })).id;

  it('lists the 5 services in Surat with "from" prices, none outside a zone', async () => {
    const res = await http()
      .get(`/v1/services?lat=${ADAJAN.lat}&lng=${ADAJAN.lng}&vehicleType=2W`)
      .set('Authorization', auth[0]!)
      .expect(200);
    expect(res.body.map((s: { code: string }) => s.code)).toEqual([
      'tyre_puncture',
      'battery_jumpstart',
      'towing',
      'fuel_delivery',
      'general_breakdown',
    ]);
    const tyre = res.body.find((s: { code: string }) => s.code === 'tyre_puncture');
    expect(tyre).toMatchObject({ fromPrice: 19900 + 10000, needsDropLocation: false });
    expect(res.body.find((s: { code: string }) => s.code === 'towing').needsDropLocation).toBe(
      true,
    );

    const fourW = await http()
      .get(`/v1/services?lat=${ADAJAN.lat}&lng=${ADAJAN.lng}&vehicleType=4W`)
      .set('Authorization', auth[0]!)
      .expect(200);
    expect(fourW.body.find((s: { code: string }) => s.code === 'tyre_puncture').fromPrice).toBe(
      29900 + 20000,
    );

    await http()
      .get(`/v1/services?lat=${MUMBAI.lat}&lng=${MUMBAI.lng}`)
      .set('Authorization', auth[0]!)
      .expect(200, []);
    await http().get('/v1/services?lat=abc&lng=1').set('Authorization', auth[0]!).expect(400);
  });

  it('estimates visit fee + labour, plus active surcharges, and signs a snapshot', async () => {
    const zone = (await prisma.zone.findFirstOrThrow({ where: { name: 'Surat City' } })).id;
    const night = await prisma.surcharge.create({
      data: {
        zoneId: zone,
        type: 'night',
        amount: 10000n,
        startsAt: new Date('1970-01-01T00:00:00Z'),
        endsAt: new Date('1970-01-01T00:00:00Z'),
      },
    });
    const highway = await prisma.surcharge.create({
      data: { zoneId: zone, type: 'highway', amount: null, percent: 10 },
    });
    surcharges.push(night.id, highway.id);

    const res = await http()
      .post('/v1/customer/estimates')
      .set('Authorization', auth[0]!)
      .send({
        serviceId: await service('tyre_puncture'),
        vehicleType: '2W',
        location: ADAJAN,
        onHighway: true,
      })
      .expect(200);
    // base 299–449; night +100; highway +10% of each end (29.90 / 44.90)
    expect(res.body).toMatchObject({
      visitFee: 19900,
      labourMin: 10000,
      labourMax: 25000,
      totalMin: 29900 + 10000 + 2990,
      totalMax: 44900 + 10000 + 4490,
    });
    expect(res.body.surcharges).toEqual([
      { type: 'night', label: 'Night charge', min: 10000, max: 10000 },
      { type: 'highway', label: 'Highway charge', min: 2990, max: 4490 },
    ]);

    const snap = await pricing.verifySnapshot(res.body.priceSnapshotId, ids[0]!);
    expect(snap).toMatchObject({
      totalMin: res.body.totalMin,
      totalMax: res.body.totalMax,
      zoneId: zone,
      vehicleType: '2W',
    });
    await expect(pricing.verifySnapshot(res.body.priceSnapshotId, ids[1]!)).rejects.toThrow(
      /Invalid price snapshot/,
    );
    await expect(pricing.verifySnapshot(`${res.body.priceSnapshotId}x`, ids[0]!)).rejects.toThrow(
      /Invalid price snapshot/,
    );

    await prisma.surcharge.deleteMany({ where: { id: { in: surcharges } } });
    surcharges.length = 0;
  });

  it('charges towing per km to the drop location and requires one', async () => {
    const towing = await service('towing');
    await http()
      .post('/v1/customer/estimates')
      .set('Authorization', auth[0]!)
      .send({ serviceId: towing, vehicleType: '4W', location: ADAJAN })
      .expect(400);
    const res = await http()
      .post('/v1/customer/estimates')
      .set('Authorization', auth[0]!)
      .send({ serviceId: towing, vehicleType: '4W', location: ADAJAN, dropLocation: VARACHHA })
      .expect(200);
    expect(res.body.distanceKm).toBe(7); // ~5.1 km straight line × 1.3, rounded up
    expect(res.body.perKmTotal).toBe(7 * 3500);
    expect(res.body.totalMin).toBe(149900 + 7 * 3500);
  });

  it('refuses locations outside every zone', async () => {
    const res = await http()
      .post('/v1/customer/estimates')
      .set('Authorization', auth[0]!)
      .send({ serviceId: await service('tyre_puncture'), vehicleType: '2W', location: MUMBAI })
      .expect(422);
    expect(res.body.code).toBe('outside_zone');
  });
});
