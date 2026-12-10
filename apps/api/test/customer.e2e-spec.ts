/**
 * Customer profile, vehicles and addresses over HTTP against the configured database (P1.1).
 * Test users use reserved test numbers and are deleted afterwards.
 */
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';

const PHONES = ['+916000000301', '+916000000302', '+916000000303'];
const EMAIL = 'p11-email-user@example.test';

describe.skipIf(!process.env.DATABASE_URL)('customer profile, vehicles, addresses (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;

  const cleanup = async () => {
    const users = await prisma.user.findMany({
      where: { OR: [{ phone: { in: PHONES } }, { email: EMAIL }] },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    await prisma.vehicle.deleteMany({ where: { customerId: { in: ids } } });
    await prisma.savedAddress.deleteMany({ where: { customerId: { in: ids } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.customerProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.mechanicProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  const tokenFor = async (data: {
    phone?: string;
    email?: string;
    role: 'customer' | 'mechanic';
  }) => {
    const user = await prisma.user.create({
      data: { ...data, phoneVerifiedAt: data.phone ? new Date() : null },
    });
    const t = await tokens.issueForLogin({ typ: 'user', sub: user.id, role: data.role });
    return `Bearer ${t.accessToken}`;
  };

  beforeAll(async () => {
    process.env.OTP_DEV_MODE = 'true';
    process.env.REDIS_URL = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('v1');
    await app.init();
    prisma = app.get(PrismaService);
    tokens = app.get(TokensService);
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('vehicles: first is default, plate normalised, default moves, duplicate plate refused, soft delete', async () => {
    const auth = await tokenFor({ phone: PHONES[0], role: 'customer' });
    await http().get('/v1/customer/vehicles').set('Authorization', auth).expect(200, []);

    const a = await http()
      .post('/v1/customer/vehicles')
      .set('Authorization', auth)
      .send({
        type: '2W',
        brand: 'Honda',
        model: 'Activa 6G',
        fuel: 'petrol',
        plateNumber: 'gj 05 ab 1234',
      })
      .expect(201);
    expect(a.body).toMatchObject({ type: '2W', plateNumber: 'GJ05AB1234', isDefault: true });

    const b = await http()
      .post('/v1/customer/vehicles')
      .set('Authorization', auth)
      .send({ type: '4W', brand: 'Maruti', model: 'Swift', fuel: 'cng', plateNumber: 'GJ05CD9876' })
      .expect(201);
    expect(b.body.isDefault).toBe(false);

    await http()
      .post('/v1/customer/vehicles')
      .set('Authorization', auth)
      .send({ type: '2W', brand: 'TVS', model: 'Jupiter', plateNumber: 'GJ-05-AB-1234' })
      .expect(409);
    await http()
      .post('/v1/customer/vehicles')
      .set('Authorization', auth)
      .send({ type: '2W', brand: 'X', model: 'Y', plateNumber: '1234' })
      .expect(400);

    await http()
      .patch(`/v1/customer/vehicles/${b.body.id}`)
      .set('Authorization', auth)
      .send({ isDefault: true })
      .expect(200);
    const afterDefault = await http()
      .get('/v1/customer/vehicles')
      .set('Authorization', auth)
      .expect(200);
    expect(
      afterDefault.body.map((v: { id: string; isDefault: boolean }) => [v.id, v.isDefault]),
    ).toEqual([
      [b.body.id, true],
      [a.body.id, false],
    ]);

    const edited = await http()
      .patch(`/v1/customer/vehicles/${a.body.id}`)
      .set('Authorization', auth)
      .send({ model: 'Activa 125', year: 2022 })
      .expect(200);
    expect(edited.body).toMatchObject({ model: 'Activa 125', year: 2022 });

    // deleting the default hands it to the remaining vehicle; the row stays (soft delete)
    await http()
      .delete(`/v1/customer/vehicles/${b.body.id}`)
      .set('Authorization', auth)
      .expect(200);
    const remaining = await http()
      .get('/v1/customer/vehicles')
      .set('Authorization', auth)
      .expect(200);
    expect(remaining.body).toHaveLength(1);
    expect(remaining.body[0]).toMatchObject({ id: a.body.id, isDefault: true });
    expect(await prisma.vehicle.findUnique({ where: { id: b.body.id } })).not.toBeNull();

    // the deleted plate can be added again
    await http()
      .post('/v1/customer/vehicles')
      .set('Authorization', auth)
      .send({ type: '4W', brand: 'Maruti', model: 'Swift', plateNumber: 'GJ05CD9876' })
      .expect(201);
  });

  it('addresses: save with a map pin, edit, delete', async () => {
    const auth = await tokenFor({ phone: PHONES[1], role: 'customer' });
    const created = await http()
      .post('/v1/customer/addresses')
      .set('Authorization', auth)
      .send({
        label: 'Home',
        addressLine: '12, Shanti Nagar, Adajan',
        location: { lat: 21.1959, lng: 72.7933 },
      })
      .expect(201);
    expect(created.body).toMatchObject({ label: 'Home', location: { lat: 21.1959, lng: 72.7933 } });

    const moved = await http()
      .patch(`/v1/customer/addresses/${created.body.id}`)
      .set('Authorization', auth)
      .send({ location: { lat: 21.17, lng: 72.83 }, label: 'Work' })
      .expect(200);
    expect(moved.body).toMatchObject({
      label: 'Work',
      addressLine: '12, Shanti Nagar, Adajan',
      location: { lat: 21.17, lng: 72.83 },
    });

    await http()
      .post('/v1/customer/addresses')
      .set('Authorization', auth)
      .send({ addressLine: 'x', location: { lat: 99, lng: 0 } })
      .expect(400);
    await http()
      .delete(`/v1/customer/addresses/${created.body.id}`)
      .set('Authorization', auth)
      .expect(200);
    await http().get('/v1/customer/addresses').set('Authorization', auth).expect(200, []);
  });

  it("can't see or change another customer's data, and mechanics are refused", async () => {
    const owner = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[0] } });
    const vehicle = await prisma.vehicle.findFirstOrThrow({
      where: { customerId: owner.id, deletedAt: null },
    });
    const other = await tokenFor({ email: EMAIL, role: 'customer' });
    await http()
      .patch(`/v1/customer/vehicles/${vehicle.id}`)
      .set('Authorization', other)
      .send({ isDefault: true })
      .expect(404);
    await http()
      .delete(`/v1/customer/vehicles/${vehicle.id}`)
      .set('Authorization', other)
      .expect(404);
    const mechanic = await tokenFor({ phone: PHONES[2], role: 'mechanic' });
    await http().get('/v1/customer/vehicles').set('Authorization', mechanic).expect(403);
  });

  it('an email user adds and verifies a phone; a taken number is refused', async () => {
    const user = await prisma.user.findFirstOrThrow({ where: { email: EMAIL } });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: user.id, role: 'customer' })).accessToken}`;
    await http()
      .post('/v1/me/phone/otp')
      .set('Authorization', auth)
      .send({ phone: PHONES[0] })
      .expect(409);

    const fresh = '+916000000309';
    PHONES.push(fresh);
    await http()
      .post('/v1/me/phone/otp')
      .set('Authorization', auth)
      .send({ phone: fresh })
      .expect(200);
    await http()
      .post('/v1/me/phone/verify')
      .set('Authorization', auth)
      .send({ phone: fresh, code: '000000' })
      .expect(401);
    const me = await http()
      .post('/v1/me/phone/verify')
      .set('Authorization', auth)
      .send({ phone: fresh, code: '123456' })
      .expect(200);
    expect(me.body.phone).toBe(fresh);
    expect(me.body.phoneVerifiedAt).toBeTruthy();
  });
});
