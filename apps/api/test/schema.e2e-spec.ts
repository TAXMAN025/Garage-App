/**
 * Checks the hand-written parts of the init migration against a real database: CHECK constraints,
 * partial unique indexes and the PostGIS zone lookup. Every case runs inside a transaction that is
 * always rolled back, so it is safe against a shared dev branch. Needs a migrated + seeded database
 * (DATABASE_URL in apps/api/.env); skipped when none is configured.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import { findZoneForPoint, insertJob } from '../src/database/geo.js';

const url = process.env.DATABASE_URL;

class Rollback extends Error {}

describe.skipIf(!url)('database schema (P0.4)', () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? '' }) });
  const surat = { lng: 72.8311, lat: 21.1959 };

  afterAll(async () => {
    await prisma.$disconnect();
  });

  /** Run fn in a transaction and always roll back. Resolves with fn's result, rejects with fn's error. */
  const inRollback = async <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> => {
    let result: T | undefined;
    try {
      await prisma.$transaction(async (tx) => {
        result = await fn(tx);
        throw new Rollback();
      });
    } catch (error) {
      if (!(error instanceof Rollback)) throw error;
    }
    return result as T;
  };

  /** A customer with a vehicle, plus the seeded zone and a service, for building jobs. */
  const fixture = async (tx: Prisma.TransactionClient) => {
    const customer = await tx.user.create({ data: { role: 'customer', phone: '+919900000001' } });
    const vehicle = await tx.vehicle.create({
      data: {
        customerId: customer.id,
        type: 'two_w',
        brand: 'Honda',
        model: 'Activa',
        plateNumber: 'GJ05AB1234',
      },
    });
    const service = await tx.service.findUniqueOrThrow({ where: { code: 'tyre_puncture' } });
    const zone = await findZoneForPoint(tx, surat);
    if (!zone) throw new Error('Seeded Surat zone not found; run prisma db seed');
    const job = (code: string) =>
      insertJob(tx, {
        code,
        customerId: customer.id,
        vehicleId: vehicle.id,
        serviceId: service.id,
        zoneId: zone.id,
        pickup: surat,
      });
    return { customer, vehicle, job };
  };

  it('seeded the catalogue: 5 services with skills and 15 prices in paise', async () => {
    const services = await prisma.service.findMany({
      include: { requiredSkills: true, prices: true },
    });
    expect(services.map((s) => s.code).sort()).toEqual([
      'battery_jumpstart',
      'fuel_delivery',
      'general_breakdown',
      'towing',
      'tyre_puncture',
    ]);
    for (const s of services) {
      expect(s.requiredSkills.length).toBeGreaterThan(0);
      expect(s.prices).toHaveLength(3);
    }
    const tyre2w = services
      .find((s) => s.code === 'tyre_puncture')
      ?.prices.find((p) => p.vehicleType === 'two_w');
    expect(tyre2w?.visitFee).toBe(19900n);
  });

  it('finds the Surat zone for a point in the city and none outside it', async () => {
    expect(await findZoneForPoint(prisma, surat)).not.toBeNull();
    expect(await findZoneForPoint(prisma, { lng: 72.8777, lat: 19.076 })).toBeNull(); // Mumbai
  });

  it('gives ids that are UUID v7', async () => {
    const id = await inRollback((tx) =>
      tx.user.create({ data: { role: 'customer', email: 'v7@example.test' } }).then((u) => u.id),
    );
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('requires a phone or an email on users', async () => {
    await expect(
      inRollback((tx) => tx.user.create({ data: { role: 'customer' } })),
    ).rejects.toThrow(/users_phone_or_email/);
  });

  it('allows the same email once per role (case-insensitive)', async () => {
    await expect(
      inRollback(async (tx) => {
        await tx.user.create({ data: { role: 'customer', email: 'same@example.test' } });
        await tx.user.create({ data: { role: 'mechanic', email: 'same@example.test' } });
        await tx.user.create({ data: { role: 'customer', email: 'SAME@example.test' } });
      }),
    ).rejects.toThrow(/users_email_role_key|Unique constraint/);
  });

  it('allows only one active job per customer', async () => {
    await expect(
      inRollback(async (tx) => {
        const { job } = await fixture(tx);
        await job('GRG-TEST1');
        await job('GRG-TEST2');
      }),
    ).rejects.toThrow(/one_active_job_per_customer|Unique constraint/);
  });

  it('allows a new job once the previous one is closed', async () => {
    const second = await inRollback(async (tx) => {
      const { job } = await fixture(tx);
      const first = await job('GRG-TEST1');
      await tx.job.update({ where: { id: first }, data: { status: 'cancelled' } }); // test setup only
      return job('GRG-TEST2');
    });
    expect(second).toBeTruthy();
  });

  it('allows only one approved quote per job', async () => {
    await expect(
      inRollback(async (tx) => {
        const { job } = await fixture(tx);
        const jobId = await job('GRG-TEST1');
        await tx.quote.create({
          data: { jobId, version: 1, status: 'approved', subtotal: 19900n, total: 19900n },
        });
        await tx.quote.create({
          data: { jobId, version: 2, status: 'approved', subtotal: 29900n, total: 29900n },
        });
      }),
    ).rejects.toThrow(/one_approved_quote|Unique constraint/);
  });

  it('rejects a full ID number on KYC documents (last 4 digits only)', async () => {
    await expect(
      inRollback(async (tx) => {
        const mechanic = await tx.user.create({
          data: { role: 'mechanic', phone: '+919900000002' },
        });
        await tx.mechanicDocument.create({
          data: {
            mechanicId: mechanic.id,
            docType: 'aadhaar',
            fileKey: 'kyc/x.jpg',
            docNumberMasked: '123412341234',
          },
        });
      }),
    ).rejects.toThrow(/mechanic_documents_masked_check/);
  });

  it('rejects ratings outside 1 to 5 and unknown statuses', async () => {
    await expect(
      inRollback((tx) =>
        tx.user.create({ data: { role: 'customer', phone: '+919900000003', status: 'gone' } }),
      ),
    ).rejects.toThrow(/users_status_check/);
    await expect(
      inRollback(async (tx) => {
        const { customer, job } = await fixture(tx);
        const mechanic = await tx.user.create({
          data: { role: 'mechanic', phone: '+919900000004' },
        });
        const jobId = await job('GRG-TEST1');
        await tx.review.create({
          data: { jobId, reviewerId: customer.id, revieweeId: mechanic.id, rating: 6 },
        });
      }),
    ).rejects.toThrow(/reviews_rating_check/);
  });

  it('requires an account id on mechanic ledger rows and none on platform rows', async () => {
    await expect(
      inRollback((tx) =>
        tx.ledgerEntry.create({
          data: { accountType: 'mechanic', entryType: 'job_earning', amount: 10000n },
        }),
      ),
    ).rejects.toThrow(/ledger_entries_account_id_check/);
  });
});
