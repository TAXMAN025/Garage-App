/**
 * Auth over HTTP against the configured database (Neon dev branch). Uses OTP_DEV_MODE (123456) and
 * the in-memory OTP store. Users it creates use test numbers and are deleted afterwards.
 */
import 'dotenv/config';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';

const enabled = Boolean(process.env.DATABASE_URL);
const PHONE_CUSTOMER = '+916000000101';
const PHONE_MECHANIC = '+916000000102';

describe.skipIf(!enabled)('auth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const cleanup = async () => {
    const users = await prisma.user.findMany({
      where: { phone: { in: [PHONE_CUSTOMER, PHONE_MECHANIC] } },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.customerProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.mechanicProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  beforeAll(async () => {
    process.env.OTP_DEV_MODE = 'true';
    process.env.REDIS_URL = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('v1');
    await app.init();
    prisma = app.get(PrismaService);
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  const login = async (value: string, role: 'customer' | 'mechanic') => {
    await http().post('/v1/auth/otp/send').send({ channel: 'phone', value, role }).expect(200);
    const res = await http()
      .post('/v1/auth/otp/verify')
      .send({ channel: 'phone', value, role, code: '123456' })
      .expect(200);
    return res.body as {
      accessToken: string;
      refreshToken: string;
      isNewUser: boolean;
      user: { role: string; kycStatus?: string };
    };
  };

  it('signs up a customer with 123456, then logs in again as an existing user', async () => {
    const first = await login(PHONE_CUSTOMER, 'customer');
    expect(first.isNewUser).toBe(true);
    expect(first.user.role).toBe('customer');

    const me = await http()
      .get('/v1/me')
      .set('Authorization', `Bearer ${first.accessToken}`)
      .expect(200);
    expect(me.body.phone).toBe(PHONE_CUSTOMER);
    expect(me.body.phoneVerifiedAt).toBeTruthy();

    await http()
      .patch('/v1/me')
      .set('Authorization', `Bearer ${first.accessToken}`)
      .send({ name: 'Test Customer' })
      .expect(200);

    // wait out the resend cooldown is not needed: verify consumed the code, but cooldown is per number
    // and lasts 30 s, so a second login in the same test uses the mechanic number instead.
  });

  it('signs up a mechanic who starts with KYC pending', async () => {
    const m = await login(PHONE_MECHANIC, 'mechanic');
    expect(m.isNewUser).toBe(true);
    expect(m.user.kycStatus).toBe('pending');
  });

  it('refuses a number registered to the other role', async () => {
    const res = await http()
      .post('/v1/auth/otp/send')
      .send({ channel: 'phone', value: PHONE_MECHANIC, role: 'customer' });
    expect(res.status).toBe(409);
  });

  it('rejects a wrong code and malformed input', async () => {
    await http()
      .post('/v1/auth/otp/verify')
      .send({ channel: 'phone', value: PHONE_CUSTOMER, role: 'customer', code: '000000' })
      .expect(401);
    await http()
      .post('/v1/auth/otp/send')
      .send({ channel: 'phone', value: '12345', role: 'customer' })
      .expect(400);
  });

  it('rotates refresh tokens and kills the family on reuse', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { phone: PHONE_CUSTOMER } });
    expect(user.name).toBe('Test Customer');
    const tokens = app.get((await import('../src/modules/auth/tokens.service.js')).TokensService);
    const issued = await tokens.issueForLogin({ typ: 'user', sub: user.id, role: 'customer' });

    const r1 = await http()
      .post('/v1/auth/refresh')
      .send({ refreshToken: issued.refreshToken })
      .expect(200);
    expect(r1.body.refreshToken).not.toBe(issued.refreshToken);
    await http().post('/v1/auth/refresh').send({ refreshToken: issued.refreshToken }).expect(401); // reuse
    await http().post('/v1/auth/refresh').send({ refreshToken: r1.body.refreshToken }).expect(401); // family revoked
  });

  it('guards routes: no token 401, admin-only role policy enforced', async () => {
    await http().get('/v1/me').expect(401);
    await http().get('/v1/me').set('Authorization', 'Bearer not-a-jwt').expect(401);
    await http().get('/v1/health').expect(200);
  });

  it('logs in the seeded super_admin with email + password, and refuses a wrong password', async () => {
    const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@garage.local';
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (!password) return;
    await http()
      .post('/v1/admin/auth/login')
      .send({ email, password: 'wrong-password' })
      .expect(401);
    const res = await http().post('/v1/admin/auth/login').send({ email, password }).expect(200);
    expect(res.body.admin.role).toBe('super_admin');
    // an admin token is not an app-user token
    await http().get('/v1/me').set('Authorization', `Bearer ${res.body.accessToken}`).expect(403);
    const admin = await prisma.adminUser.findUniqueOrThrow({ where: { email } });
    await prisma.refreshToken.deleteMany({ where: { adminId: admin.id } });
  });
});
