/**
 * Mechanic onboarding and KYC over HTTP (P1.2): presigned uploads to private storage, submit,
 * status, resubmit after a rejection. Uses the local storage driver and the configured database.
 */
import { rm } from 'node:fs/promises';
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';

const PHONES = ['+916000000401', '+916000000402', '+916000000403', '+916000000404'];
const NO_PHONE_EMAIL = 'p12-no-phone@example.test';
// A tiny valid JPEG header is enough: storage checks presence and size, not image content.
const JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
]);

describe.skipIf(!process.env.DATABASE_URL)('mechanic KYC (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;

  const cleanup = async () => {
    const users = await prisma.user.findMany({
      where: { OR: [{ phone: { in: PHONES } }, { email: NO_PHONE_EMAIL }] },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    const where = { mechanicId: { in: ids } };
    await prisma.subscriptionPayment.deleteMany({ where });
    await prisma.mechanicSubscription.deleteMany({ where });
    await prisma.mechanicDocument.deleteMany({ where });
    await prisma.mechanicSkill.deleteMany({ where });
    await prisma.mechanicVehicleType.deleteMany({ where });
    await prisma.mechanicEquipment.deleteMany({ where });
    await prisma.mechanicBankAccount.deleteMany({ where });
    await prisma.mechanicProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.customerProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  /** A mechanic who signed up and (by default) bought the plan, as the app does before KYC. */
  const mechanic = async (data: { phone?: string; email?: string }, paid = true) => {
    const user = await prisma.user.create({
      data: {
        ...data,
        role: 'mechanic',
        phoneVerifiedAt: data.phone ? new Date() : null,
        mechanicProfile: { create: {} },
      },
    });
    const t = await tokens.issueForLogin({ typ: 'user', sub: user.id, role: 'mechanic' });
    const auth = `Bearer ${t.accessToken}`;
    if (paid) {
      await request(app.getHttpServer())
        .post('/v1/mechanic/subscription/purchase')
        .set('Authorization', auth)
        .send({ idempotencyKey: `kyc-e2e-${user.id}` })
        .expect(200);
    }
    return { id: user.id, auth };
  };

  beforeAll(async () => {
    process.env.OTP_DEV_MODE = 'true';
    process.env.REDIS_URL = '';
    process.env.STORAGE_DRIVER = 'local';
    process.env.STORAGE_LOCAL_DIR = '.storage-test';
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
    await rm('.storage-test', { recursive: true, force: true });
  });

  const http = () => request(app.getHttpServer());

  /** Ask for a presigned URL, then PUT the file to it like the app does. */
  const upload = async (auth: string, purpose: string) => {
    const res = await http()
      .post('/v1/mechanic/kyc/uploads')
      .set('Authorization', auth)
      .send({ purpose, contentType: 'image/jpeg' })
      .expect(200);
    const url = new URL(res.body.url);
    await http()
      .put(`${url.pathname}${url.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(JPEG)
      .expect(200);
    return res.body.key as string;
  };

  const payload = async (auth: string) => {
    const options = await http()
      .get('/v1/catalogue/options')
      .set('Authorization', auth)
      .expect(200);
    const skill = options.body.skills.find((s: { code: string }) => s.code === 'tyre_repair');
    const eq = options.body.equipment.find((e: { code: string }) => e.code === 'air_compressor');
    return {
      name: 'Test Mechanic',
      homeArea: 'Adajan',
      avatarKey: await upload(auth, 'avatar'),
      skillIds: [skill.id],
      vehicleTypes: ['2W', '4W'],
      equipmentIds: [eq.id],
      documents: [
        { docType: 'aadhaar', fileKey: await upload(auth, 'aadhaar'), last4: '1234' },
        {
          docType: 'driving_licence',
          fileKey: await upload(auth, 'driving_licence'),
          last4: '5678',
        },
        { docType: 'selfie', fileKey: await upload(auth, 'selfie'), last4: null },
      ],
      bank: { holder: 'Test Mechanic', accountNumber: '123456789012', ifsc: 'hdfc0001234' },
    };
  };

  it('submits full KYC and lands in "submitted" with only last-4 digits stored', async () => {
    const m = await mechanic({ phone: PHONES[0] });
    const before = await http()
      .get('/v1/mechanic/profile')
      .set('Authorization', m.auth)
      .expect(200);
    expect(before.body.kycStatus).toBe('pending');

    const res = await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', m.auth)
      .send(await payload(m.auth))
      .expect(200);
    expect(res.body).toMatchObject({
      kycStatus: 'submitted',
      name: 'Test Mechanic',
      homeArea: 'Adajan',
      vehicleTypes: ['2W', '4W'],
      bank: { accountLast4: '9012', ifsc: 'HDFC0001234' },
    });
    expect(
      res.body.documents
        .map((d: { docType: string; status: string }) => `${d.docType}:${d.status}`)
        .sort(),
    ).toEqual(['aadhaar:pending', 'driving_licence:pending', 'selfie:pending']);
    expect(res.body.avatarUrl).toMatch(/\/v1\/storage\/local\?key=avatars%2F/);
    const bank = await prisma.mechanicBankAccount.findFirstOrThrow({ where: { mechanicId: m.id } });
    expect(JSON.stringify(bank)).not.toContain('123456789012');

    // can't submit again while under review
    await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', m.auth)
      .send(await payload(m.auth))
      .expect(409);
  });

  it('serves a document only through a signed, expiring link', async () => {
    const m = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[0] } });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: m.id, role: 'mechanic' })).accessToken}`;
    const doc = await prisma.mechanicDocument.findFirstOrThrow({
      where: { mechanicId: m.id, docType: 'aadhaar' },
    });
    const link = await http()
      .get(`/v1/mechanic/documents/${doc.id}/url`)
      .set('Authorization', auth)
      .expect(200);
    const url = new URL(link.body.url);
    const file = await http().get(`${url.pathname}${url.search}`).expect(200);
    expect(file.headers['content-type']).toBe('image/jpeg');
    url.searchParams.set('sig', '0'.repeat(64));
    await http().get(`${url.pathname}${url.search}`).expect(403);
    await http()
      .get(`/v1/storage/local?key=${encodeURIComponent(doc.fileKey)}`)
      .expect(403);
  });

  it('resubmits only the rejected document after a rejection', async () => {
    const m = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[0] } });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: m.id, role: 'mechanic' })).accessToken}`;
    // simulate the admin review (P1.3): approve two, reject the licence
    await prisma.mechanicDocument.updateMany({
      where: { mechanicId: m.id },
      data: { status: 'approved' },
    });
    await prisma.mechanicDocument.updateMany({
      where: { mechanicId: m.id, docType: 'driving_licence' },
      data: { status: 'rejected', rejectionReason: 'Photo is blurry' },
    });
    await prisma.mechanicProfile.update({
      where: { userId: m.id },
      data: { kycStatus: 'rejected' },
    });

    const rejected = await http()
      .get('/v1/mechanic/profile')
      .set('Authorization', auth)
      .expect(200);
    expect(
      rejected.body.documents.find((d: { docType: string }) => d.docType === 'driving_licence'),
    ).toMatchObject({
      status: 'rejected',
      rejectionReason: 'Photo is blurry',
    });

    const full = await payload(auth);
    const res = await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', auth)
      .send({
        ...full,
        avatarKey: null,
        bank: undefined,
        documents: [
          {
            docType: 'driving_licence',
            fileKey: await upload(auth, 'driving_licence'),
            last4: '9999',
          },
        ],
      })
      .expect(200);
    expect(res.body.kycStatus).toBe('submitted');
    const byType = Object.fromEntries(
      res.body.documents.map((d: { docType: string; status: string }) => [d.docType, d.status]),
    );
    expect(byType).toEqual({ aadhaar: 'approved', selfie: 'approved', driving_licence: 'pending' });
  });

  it('refuses KYC without a verified phone, with missing documents, and with files that are not yours', async () => {
    const noPhone = await mechanic({ email: NO_PHONE_EMAIL });
    const res = await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', noPhone.auth)
      .send(await payload(noPhone.auth))
      .expect(403);
    expect(res.body.code).toBe('phone_required');

    const m = await mechanic({ phone: PHONES[1] });
    const full = await payload(m.auth);
    await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', m.auth)
      .send({ ...full, documents: full.documents.filter((d) => d.docType !== 'selfie') })
      .expect(400);

    const other = await prisma.mechanicDocument.findFirstOrThrow({
      where: { docType: 'aadhaar', mechanic: { phone: PHONES[0] } },
    });
    await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', m.auth)
      .send({
        ...full,
        documents: [
          ...full.documents.filter((d) => d.docType !== 'aadhaar'),
          { docType: 'aadhaar', fileKey: other.fileKey, last4: '1234' },
        ],
      })
      .expect(403);

    // a key that was presigned but never uploaded
    const presigned = await http()
      .post('/v1/mechanic/kyc/uploads')
      .set('Authorization', m.auth)
      .send({ purpose: 'pan', contentType: 'image/jpeg' })
      .expect(200);
    await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', m.auth)
      .send({
        ...full,
        documents: [
          ...full.documents,
          { docType: 'pan', fileKey: presigned.body.key, last4: 'AB12' },
        ],
      })
      .expect(400);

    // full ID numbers are rejected by validation
    await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', m.auth)
      .send({
        ...full,
        documents: full.documents.map((d) =>
          d.docType === 'aadhaar' ? { ...d, last4: '123412341234' } : d,
        ),
      })
      .expect(400);
  });

  it('keeps KYC routes away from customers', async () => {
    const customer = await prisma.user.create({
      data: { role: 'customer', email: 'p12-customer@example.test' },
    });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: customer.id, role: 'customer' })).accessToken}`;
    await http().get('/v1/mechanic/profile').set('Authorization', auth).expect(403);
    await http()
      .post('/v1/mechanic/kyc/uploads')
      .set('Authorization', auth)
      .send({ purpose: 'aadhaar', contentType: 'image/jpeg' })
      .expect(403);
    await prisma.refreshToken.deleteMany({ where: { userId: customer.id } });
    await prisma.user.delete({ where: { id: customer.id } });
  });

  it('refuses KYC before the subscription is bought', async () => {
    const m = await mechanic({ phone: PHONES[3] }, false);
    const res = await http()
      .post('/v1/mechanic/kyc')
      .set('Authorization', m.auth)
      .send(await payload(m.auth))
      .expect(403);
    expect(res.body.code).toBe('subscription_required');
  });

  it('lets a mechanic cancel sign-up before submitting, freeing the number for a customer', async () => {
    const m = await mechanic({ phone: PHONES[2] });
    await http().delete('/v1/mechanic/signup').set('Authorization', m.auth).expect(204);
    expect(await prisma.user.findUnique({ where: { id: m.id } })).toBeNull();
    // The mock payment made at sign-up goes with the account.
    expect(await prisma.subscriptionPayment.count({ where: { mechanicId: m.id } })).toBe(0);

    await http()
      .post('/v1/auth/otp/send')
      .send({ channel: 'phone', value: PHONES[2], role: 'customer' })
      .expect(200);
    const res = await http()
      .post('/v1/auth/otp/verify')
      .send({ channel: 'phone', value: PHONES[2], role: 'customer', code: '123456' })
      .expect(200);
    expect(res.body.user.role).toBe('customer');
  });

  it('refuses to cancel sign-up once KYC was submitted', async () => {
    const m = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[0] } });
    const t = await tokens.issueForLogin({ typ: 'user', sub: m.id, role: 'mechanic' });
    await http()
      .delete('/v1/mechanic/signup')
      .set('Authorization', `Bearer ${t.accessToken}`)
      .expect(409);
    expect(await prisma.user.findUnique({ where: { id: m.id } })).not.toBeNull();
  });
});
