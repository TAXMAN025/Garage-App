/**
 * Booking (P2.1): estimate → media uploads → POST /customer/jobs → job in 'searching'.
 */
import { rm } from 'node:fs/promises';
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';
import { JOB_CODE_PATTERN } from '../src/modules/jobs/job-code.js';

const PHONES = ['+916000000801', '+916000000802'];
const EMAIL_ONLY = 'p21-no-phone@example.test';
const ADAJAN = { lat: 21.1959, lng: 72.7933 };
const VARACHHA = { lat: 21.2049, lng: 72.8411 };
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);

/**
 * Bookings now start matching straight away; with nobody online a job goes to no_mechanic at once.
 * These tests are about booking and cancelling, so keep one eligible mechanic near Adajan.
 */
const HOLDER_PHONE = '+916000000999';
async function addHolderMechanic(prisma: PrismaService) {
  const { setMechanicLocation } = await import('../src/database/geo.js');
  await removeHolderMechanic(prisma);
  const skill = await prisma.skill.findUniqueOrThrow({ where: { code: 'tyre_repair' } });
  const u = await prisma.user.create({
    data: {
      role: 'mechanic',
      phone: HOLDER_PHONE,
      phoneVerifiedAt: new Date(),
      mechanicProfile: {
        create: {
          kycStatus: 'approved',
          isOnline: true,
          subscriptionActiveUntil: new Date(Date.now() + 30 * 86_400_000),
        },
      },
    },
  });
  await prisma.mechanicSkill.create({ data: { mechanicId: u.id, skillId: skill.id } });
  await prisma.mechanicVehicleType.createMany({
    data: [
      { mechanicId: u.id, vehicleType: 'two_w' },
      { mechanicId: u.id, vehicleType: 'four_w' },
    ],
  });
  const towSkill = await prisma.skill.findUniqueOrThrow({ where: { code: 'towing' } });
  const truck = await prisma.equipment.findUniqueOrThrow({ where: { code: 'tow_truck' } });
  await prisma.mechanicSkill.create({ data: { mechanicId: u.id, skillId: towSkill.id } });
  await prisma.mechanicEquipment.create({ data: { mechanicId: u.id, equipmentId: truck.id } });
  await setMechanicLocation(prisma, u.id, { lat: 21.1969, lng: 72.7933 });
}
async function removeHolderMechanic(prisma: PrismaService) {
  const u = await prisma.user.findUnique({ where: { phone: HOLDER_PHONE } });
  if (!u) return;
  await prisma.jobOffer.deleteMany({ where: { mechanicId: u.id } });
  await prisma.mechanicSkill.deleteMany({ where: { mechanicId: u.id } });
  await prisma.mechanicVehicleType.deleteMany({ where: { mechanicId: u.id } });
  await prisma.mechanicEquipment.deleteMany({ where: { mechanicId: u.id } });
  await prisma.mechanicProfile.delete({ where: { userId: u.id } });
  await prisma.user.delete({ where: { id: u.id } });
}

describe.skipIf(!process.env.DATABASE_URL)('booking (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;

  const cleanup = async () => {
    const users = await prisma.user.findMany({
      where: { OR: [{ phone: { in: PHONES } }, { email: EMAIL_ONLY }] },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    const jobs = await prisma.job.findMany({
      where: { customerId: { in: ids } },
      select: { id: true },
    });
    const jobIds = jobs.map((j) => j.id);
    await prisma.jobOffer.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.jobMedia.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.jobStatusEvent.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.job.deleteMany({ where: { id: { in: jobIds } } });
    await prisma.vehicle.deleteMany({ where: { customerId: { in: ids } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  const customer = async (data: { phone?: string; email?: string }) => {
    const u = await prisma.user.create({
      data: { ...data, role: 'customer', phoneVerifiedAt: data.phone ? new Date() : null },
    });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: u.id, role: 'customer' })).accessToken}`;
    const two = await prisma.vehicle.create({
      data: {
        customerId: u.id,
        type: 'two_w',
        brand: 'Honda',
        model: 'Activa',
        plateNumber: `GJ05AB${u.id.slice(-4).replace(/\D/g, '1').padEnd(4, '1')}`,
        isDefault: true,
      },
    });
    const four = await prisma.vehicle.create({
      data: {
        customerId: u.id,
        type: 'four_w',
        brand: 'Maruti',
        model: 'Swift',
        plateNumber: 'GJ05CD1234',
      },
    });
    return { id: u.id, auth, two: two.id, four: four.id };
  };

  beforeAll(async () => {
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
    await addHolderMechanic(prisma);
  });

  afterAll(async () => {
    await cleanup();
    await removeHolderMechanic(prisma);
    await app.close();
    await rm('.storage-test', { recursive: true, force: true });
  });

  const http = () => request(app.getHttpServer());
  const serviceId = async (code: string) =>
    (await prisma.service.findUniqueOrThrow({ where: { code } })).id;
  const estimate = async (auth: string, body: object) =>
    (await http().post('/v1/customer/estimates').set('Authorization', auth).send(body).expect(200))
      .body as {
      priceSnapshotId: string;
      totalMin: number;
      totalMax: number;
    };
  const upload = async (auth: string) => {
    const res = await http()
      .post('/v1/customer/jobs/uploads')
      .set('Authorization', auth)
      .send({ kind: 'issue_photo', contentType: 'image/jpeg' })
      .expect(200);
    const url = new URL(res.body.url);
    await http()
      .put(`${url.pathname}${url.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(JPEG)
      .expect(200);
    return res.body.key as string;
  };

  it('books a tyre puncture with photos: job in searching, code, price snapshot, media, first event', async () => {
    const c = await customer({ phone: PHONES[0] });
    const tyre = await serviceId('tyre_puncture');
    const est = await estimate(c.auth, { serviceId: tyre, vehicleType: '2W', location: ADAJAN });
    const photos = [await upload(c.auth), await upload(c.auth)];

    const res = await http()
      .post('/v1/customer/jobs')
      .set('Authorization', c.auth)
      .send({
        priceSnapshotId: est.priceSnapshotId,
        serviceId: tyre,
        vehicleId: c.two,
        location: ADAJAN,
        address: 'Near Star Bazaar, Adajan',
        issueText: 'Rear tyre flat',
        issueAnswers: { 'q-tyre-which': 'Rear' },
        media: photos.map((fileKey) => ({ kind: 'issue_photo', fileKey })),
      })
      .expect(201);

    expect(res.body).toMatchObject({
      status: 'searching',
      estimateMin: est.totalMin,
      estimateMax: est.totalMax,
      pickup: { address: 'Near Star Bazaar, Adajan', location: ADAJAN },
      vehicle: { id: c.two, type: '2W' },
      mechanic: null,
    });
    expect(res.body.code).toMatch(JOB_CODE_PATTERN);
    expect(res.body.events).toEqual([
      expect.objectContaining({ from: null, to: 'searching', actor: 'customer' }),
    ]);

    const row = await prisma.job.findUniqueOrThrow({
      where: { id: res.body.id },
      include: { media: true },
    });
    expect(row.media.map((m) => m.kind)).toEqual(['issue_photo', 'issue_photo']);
    expect(row.priceSnapshot).toMatchObject({ totalMin: est.totalMin, vehicleType: '2W' });

    const active = await http()
      .get('/v1/customer/jobs/active')
      .set('Authorization', c.auth)
      .expect(200);
    expect(active.body.id).toBe(res.body.id);
  });

  it('allows one active booking per customer', async () => {
    const c = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[0] } });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: c.id, role: 'customer' })).accessToken}`;
    const vehicle = await prisma.vehicle.findFirstOrThrow({
      where: { customerId: c.id, type: 'two_w' },
    });
    const battery = await serviceId('battery_jumpstart');
    const est = await estimate(auth, { serviceId: battery, vehicleType: '2W', location: ADAJAN });
    const res = await http()
      .post('/v1/customer/jobs')
      .set('Authorization', auth)
      .send({
        priceSnapshotId: est.priceSnapshotId,
        serviceId: battery,
        vehicleId: vehicle.id,
        location: ADAJAN,
        address: 'Adajan Patiya',
      })
      .expect(409);
    expect(res.body.code).toBe('active_job');
  });

  it('keeps the price honest: snapshot must match service, vehicle type, owner and location', async () => {
    const c = await customer({ phone: PHONES[1] });
    const tyre = await serviceId('tyre_puncture');
    const est = await estimate(c.auth, { serviceId: tyre, vehicleType: '2W', location: ADAJAN });
    const base = {
      priceSnapshotId: est.priceSnapshotId,
      serviceId: tyre,
      vehicleId: c.two,
      location: ADAJAN,
      address: 'Adajan main road',
    };

    await http()
      .post('/v1/customer/jobs')
      .set('Authorization', c.auth)
      .send({ ...base, serviceId: await serviceId('battery_jumpstart') })
      .expect(400);
    await http()
      .post('/v1/customer/jobs')
      .set('Authorization', c.auth)
      .send({ ...base, vehicleId: c.four })
      .expect(400);
    await http()
      .post('/v1/customer/jobs')
      .set('Authorization', c.auth)
      .send({ ...base, priceSnapshotId: `${est.priceSnapshotId}x` })
      .expect(400);
    const moved = await http()
      .post('/v1/customer/jobs')
      .set('Authorization', c.auth)
      .send({ ...base, location: { lat: 19.076, lng: 72.8777 } })
      .expect(400);
    expect(moved.body.code).toBe('estimate_stale');

    // another customer's snapshot
    const other = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[0] } });
    const otherAuth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: other.id, role: 'customer' })).accessToken}`;
    const otherEst = await estimate(otherAuth, {
      serviceId: tyre,
      vehicleType: '2W',
      location: ADAJAN,
    });
    await http()
      .post('/v1/customer/jobs')
      .set('Authorization', c.auth)
      .send({ ...base, priceSnapshotId: otherEst.priceSnapshotId })
      .expect(400);
  });

  it('refuses media that is not yours or never finished uploading', async () => {
    const c = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[1] } });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: c.id, role: 'customer' })).accessToken}`;
    const vehicle = await prisma.vehicle.findFirstOrThrow({
      where: { customerId: c.id, type: 'two_w' },
    });
    const tyre = await serviceId('tyre_puncture');
    const est = await estimate(auth, { serviceId: tyre, vehicleType: '2W', location: ADAJAN });
    const base = {
      priceSnapshotId: est.priceSnapshotId,
      serviceId: tyre,
      vehicleId: vehicle.id,
      location: ADAJAN,
      address: 'Adajan main road',
    };
    const owner = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[0] } });
    await http()
      .post('/v1/customer/jobs')
      .set('Authorization', auth)
      .send({ ...base, media: [{ kind: 'issue_photo', fileKey: `job-media/${owner.id}/x.jpg` }] })
      .expect(403);
    const presigned = await http()
      .post('/v1/customer/jobs/uploads')
      .set('Authorization', auth)
      .send({ kind: 'issue_photo', contentType: 'image/jpeg' })
      .expect(200);
    await http()
      .post('/v1/customer/jobs')
      .set('Authorization', auth)
      .send({ ...base, media: [{ kind: 'issue_photo', fileKey: presigned.body.key }] })
      .expect(400);
    const five = Array.from({ length: 5 }, (_, i) => ({
      kind: 'issue_photo',
      fileKey: `job-media/${c.id}/${i}.jpg`,
    }));
    await http()
      .post('/v1/customer/jobs')
      .set('Authorization', auth)
      .send({ ...base, media: five })
      .expect(400);
  });

  it('books towing with a drop point; needs one', async () => {
    const c = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[1] } });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: c.id, role: 'customer' })).accessToken}`;
    const car = await prisma.vehicle.findFirstOrThrow({
      where: { customerId: c.id, type: 'four_w' },
    });
    const towing = await serviceId('towing');
    const est = await estimate(auth, {
      serviceId: towing,
      vehicleType: '4W',
      location: ADAJAN,
      dropLocation: VARACHHA,
    });
    const base = {
      priceSnapshotId: est.priceSnapshotId,
      serviceId: towing,
      vehicleId: car.id,
      location: ADAJAN,
      address: 'Adajan main road',
    };
    await http().post('/v1/customer/jobs').set('Authorization', auth).send(base).expect(400);
    const res = await http()
      .post('/v1/customer/jobs')
      .set('Authorization', auth)
      .send({ ...base, dropLocation: VARACHHA, dropAddress: 'City Garage, Varachha' })
      .expect(201);
    expect(res.body.drop).toEqual({ address: 'City Garage, Varachha', location: VARACHHA });

    // someone else can't read it
    const owner = await prisma.user.findUniqueOrThrow({ where: { phone: PHONES[0] } });
    const otherAuth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: owner.id, role: 'customer' })).accessToken}`;
    await http()
      .get(`/v1/customer/jobs/${res.body.id}`)
      .set('Authorization', otherAuth)
      .expect(404);
  });

  it('requires a verified phone to book', async () => {
    const c = await customer({ email: EMAIL_ONLY });
    const tyre = await serviceId('tyre_puncture');
    const est = await estimate(c.auth, { serviceId: tyre, vehicleType: '2W', location: ADAJAN });
    const res = await http()
      .post('/v1/customer/jobs')
      .set('Authorization', c.auth)
      .send({
        priceSnapshotId: est.priceSnapshotId,
        serviceId: tyre,
        vehicleId: c.two,
        location: ADAJAN,
        address: 'Adajan main road',
      })
      .expect(403);
    expect(res.body.code).toBe('phone_required');
  });
});

describe.skipIf(!process.env.DATABASE_URL)('cancel through the state machine (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;
  const PHONE = '+916000000901';
  const OTHER = '+916000000902';

  const cleanup = async () => {
    const users = await prisma.user.findMany({
      where: { phone: { in: [PHONE, OTHER] } },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    const jobs = await prisma.job.findMany({
      where: { customerId: { in: ids } },
      select: { id: true },
    });
    await prisma.jobOffer.deleteMany({ where: { jobId: { in: jobs.map((j) => j.id) } } });
    await prisma.jobStatusEvent.deleteMany({ where: { jobId: { in: jobs.map((j) => j.id) } } });
    await prisma.job.deleteMany({ where: { id: { in: jobs.map((j) => j.id) } } });
    await prisma.vehicle.deleteMany({ where: { customerId: { in: ids } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  beforeAll(async () => {
    process.env.REDIS_URL = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('v1');
    await app.init();
    prisma = app.get(PrismaService);
    tokens = app.get(TokensService);
    await cleanup();
    await addHolderMechanic(prisma);
  });

  afterAll(async () => {
    await cleanup();
    await removeHolderMechanic(prisma);
    await app.close();
  });

  const book = async (phone: string) => {
    const u = await prisma.user.create({
      data: { role: 'customer', phone, phoneVerifiedAt: new Date() },
    });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: u.id, role: 'customer' })).accessToken}`;
    const v = await prisma.vehicle.create({
      data: {
        customerId: u.id,
        type: 'two_w',
        brand: 'Bajaj',
        model: 'Pulsar',
        plateNumber: 'GJ05ZZ9999',
      },
    });
    const tyre = (await prisma.service.findUniqueOrThrow({ where: { code: 'tyre_puncture' } })).id;
    const est = await request(app.getHttpServer())
      .post('/v1/customer/estimates')
      .set('Authorization', auth)
      .send({ serviceId: tyre, vehicleType: '2W', location: ADAJAN })
      .expect(200);
    const job = await request(app.getHttpServer())
      .post('/v1/customer/jobs')
      .set('Authorization', auth)
      .send({
        priceSnapshotId: est.body.priceSnapshotId,
        serviceId: tyre,
        vehicleId: v.id,
        location: ADAJAN,
        address: 'Adajan main road',
      })
      .expect(201);
    return { auth, jobId: job.body.id as string };
  };

  it('cancels a searching job once; a racing second cancel is refused by the row lock', async () => {
    const { auth, jobId } = await book(PHONE);
    const [a, b] = await Promise.all([
      request(app.getHttpServer())
        .post(`/v1/customer/jobs/${jobId}/cancel`)
        .set('Authorization', auth)
        .send({ reason: 'Booked by mistake' }),
      request(app.getHttpServer())
        .post(`/v1/customer/jobs/${jobId}/cancel`)
        .set('Authorization', auth)
        .send({ reason: 'Booked by mistake' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.code).toBe('illegal_transition');

    const row = await prisma.job.findUniqueOrThrow({
      where: { id: jobId },
      include: { statusEvents: { orderBy: { createdAt: 'asc' } } },
    });
    expect(row).toMatchObject({
      status: 'cancelled',
      cancelledBy: 'customer',
      cancelReason: 'Booked by mistake',
    });
    expect(row.cancelledAt).toBeTruthy();
    expect(row.statusEvents.map((e) => `${e.fromStatus ?? '∅'}→${e.toStatus}`)).toEqual([
      '∅→searching',
      'searching→cancelled',
    ]);

    // a new booking is allowed again
    await request(app.getHttpServer())
      .get('/v1/customer/jobs/active')
      .set('Authorization', auth)
      .expect(200, '');
  });

  it("can't cancel someone else's job", async () => {
    const mine = await book(OTHER);
    const owner = await prisma.user.findUniqueOrThrow({ where: { phone: PHONE } });
    const ownerAuth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: owner.id, role: 'customer' })).accessToken}`;
    const res = await request(app.getHttpServer())
      .post(`/v1/customer/jobs/${mine.jobId}/cancel`)
      .set('Authorization', ownerAuth)
      .send({ reason: 'nope' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('not_your_job');
  });
});
