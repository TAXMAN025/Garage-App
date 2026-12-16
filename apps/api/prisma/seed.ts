/**
 * Seed data for the Surat launch: skills, equipment, the 5 MVP services with required skills, one Surat
 * zone, service_prices for 2W / 4W / commercial, and a super_admin.
 *
 * Idempotent: every row is upserted by its natural key, so `prisma db seed` can run again safely.
 * Run with: pnpm --filter api prisma db seed   (uses DATABASE_URL from apps/api/.env)
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
import { PrismaClient, VehicleType } from '../src/generated/prisma/client.js';
import { findZoneForPoint, type GeoJsonMultiPolygon, upsertZone } from '../src/database/geo.js';

const connectionString = process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL;
if (!connectionString)
  throw new Error('DATABASE_URL is not set (copy apps/api/.env.example to apps/api/.env)');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

/** Rupees to integer paise. Seed amounts are written in whole rupees for readability. */
const rs = (rupees: number): bigint => BigInt(Math.round(rupees * 100));

const skills = [
  { code: 'tyre_repair', name: 'Tyre repair' },
  { code: 'battery', name: 'Battery' },
  { code: 'engine_diag', name: 'Engine diagnosis' },
  { code: 'towing', name: 'Towing' },
  { code: 'fuel_delivery', name: 'Fuel delivery' },
] as const;

const equipment = [
  { code: 'tow_truck', name: 'Tow truck' },
  { code: 'flatbed', name: 'Flatbed' },
  { code: 'jumpstarter', name: 'Jumpstarter' },
  { code: 'air_compressor', name: 'Air compressor' },
  { code: 'fuel_can', name: 'Fuel can' },
] as const;

type SkillCode = (typeof skills)[number]['code'];
type EquipmentCode = (typeof equipment)[number]['code'];

interface IssueQuestion {
  id: string;
  label: string;
  options: string[];
}

interface PriceRow {
  visitFee: number;
  labourMin: number;
  labourMax: number;
  perKmFee?: number;
}

interface ServiceSeed {
  code: string;
  name: string;
  description: string;
  sortOrder: number;
  skills: SkillCode[];
  needsEquipment: EquipmentCode | null;
  issueQuestions: IssueQuestion[];
  /** Rupees; converted to paise on insert. */
  prices: Record<VehicleType, PriceRow>;
}

// Visit fees for 2W match the "from" prices the mobile app shows (src/mocks/catalogue.ts).
const services: ServiceSeed[] = [
  {
    code: 'tyre_puncture',
    name: 'Tyre puncture',
    description: 'Puncture repair or spare wheel change on the spot.',
    sortOrder: 1,
    skills: ['tyre_repair'],
    needsEquipment: null,
    issueQuestions: [
      { id: 'q-tyre-which', label: 'Which tyre?', options: ['Front', 'Rear', 'Not sure'] },
      { id: 'q-tyre-spare', label: 'Do you have a spare?', options: ['Yes', 'No'] },
    ],
    prices: {
      two_w: { visitFee: 199, labourMin: 100, labourMax: 250 },
      four_w: { visitFee: 299, labourMin: 200, labourMax: 500 },
      commercial: { visitFee: 499, labourMin: 400, labourMax: 1000 },
    },
  },
  {
    code: 'battery_jumpstart',
    name: 'Battery jumpstart',
    description: 'Jumpstart a dead battery, or replace it if needed.',
    sortOrder: 2,
    skills: ['battery'],
    needsEquipment: null,
    issueQuestions: [
      {
        id: 'q-battery-sound',
        label: 'What happens when you start?',
        options: ['Clicking sound', 'Nothing at all', 'Starts then dies'],
      },
    ],
    prices: {
      two_w: { visitFee: 249, labourMin: 100, labourMax: 300 },
      four_w: { visitFee: 349, labourMin: 200, labourMax: 600 },
      commercial: { visitFee: 549, labourMin: 400, labourMax: 1200 },
    },
  },
  {
    code: 'towing',
    name: 'Towing',
    description: 'Flatbed or tow truck to a garage of your choice.',
    sortOrder: 3,
    skills: ['towing'],
    needsEquipment: 'tow_truck',
    issueQuestions: [
      { id: 'q-tow-wheels', label: 'Can the wheels turn?', options: ['Yes', 'No', 'Not sure'] },
    ],
    prices: {
      two_w: { visitFee: 799, labourMin: 0, labourMax: 300, perKmFee: 20 },
      four_w: { visitFee: 1499, labourMin: 0, labourMax: 500, perKmFee: 35 },
      commercial: { visitFee: 2999, labourMin: 0, labourMax: 1000, perKmFee: 60 },
    },
  },
  {
    code: 'fuel_delivery',
    name: 'Fuel delivery',
    description: 'Up to 5 litres of petrol or diesel delivered to you.',
    sortOrder: 4,
    skills: ['fuel_delivery'],
    needsEquipment: 'fuel_can',
    issueQuestions: [{ id: 'q-fuel-type', label: 'Fuel type', options: ['Petrol', 'Diesel'] }],
    // Labour covers the delivery; the fuel itself is a separate quote line at pump price.
    prices: {
      two_w: { visitFee: 149, labourMin: 0, labourMax: 50, perKmFee: 5 },
      four_w: { visitFee: 199, labourMin: 0, labourMax: 100, perKmFee: 8 },
      commercial: { visitFee: 299, labourMin: 0, labourMax: 150, perKmFee: 10 },
    },
  },
  {
    code: 'general_breakdown',
    name: 'General breakdown',
    description: "Engine won't start, overheating, strange noises and more.",
    sortOrder: 5,
    skills: ['engine_diag'],
    needsEquipment: null,
    issueQuestions: [
      {
        id: 'q-bd-symptom',
        label: 'Main symptom',
        options: ['Won’t start', 'Overheating', 'Smoke', 'Noise', 'Other'],
      },
    ],
    prices: {
      two_w: { visitFee: 299, labourMin: 200, labourMax: 800 },
      four_w: { visitFee: 449, labourMin: 400, labourMax: 1500 },
      commercial: { visitFee: 699, labourMin: 800, labourMax: 3000 },
    },
  },
];

/**
 * Placeholder boundary roughly covering Surat city (Hazira side to Kamrej road, Utran to Sachin).
 * Replace it with the real service area drawn in the admin Zones page.
 */
const suratBoundary: GeoJsonMultiPolygon = {
  type: 'MultiPolygon',
  coordinates: [
    [
      [
        [72.7, 21.12],
        [72.74, 21.23],
        [72.8, 21.27],
        [72.88, 21.26],
        [72.93, 21.21],
        [72.94, 21.14],
        [72.9, 21.07],
        [72.83, 21.05],
        [72.75, 21.07],
        [72.7, 21.12],
      ],
    ],
  ],
};

/** Surat city centre (near Chowk Bazaar), used to check that the zone covers the city. */
const suratCentre = { lng: 72.8311, lat: 21.1959 };

const seedCatalogue = async (): Promise<Map<string, string>> => {
  const skillIds = new Map<string, string>();
  for (const s of skills) {
    const row = await prisma.skill.upsert({
      where: { code: s.code },
      create: s,
      update: { name: s.name },
    });
    skillIds.set(s.code, row.id);
  }
  const equipmentIds = new Map<string, string>();
  for (const e of equipment) {
    const row = await prisma.equipment.upsert({
      where: { code: e.code },
      create: e,
      update: { name: e.name },
    });
    equipmentIds.set(e.code, row.id);
  }

  const serviceIds = new Map<string, string>();
  for (const s of services) {
    const data = {
      name: s.name,
      description: s.description,
      sortOrder: s.sortOrder,
      isActive: true,
      issueQuestions: s.issueQuestions as unknown as object, // Json column; plain serialisable data
      needsEquipmentId: s.needsEquipment ? (equipmentIds.get(s.needsEquipment) ?? null) : null,
    };
    const row = await prisma.service.upsert({
      where: { code: s.code },
      create: { code: s.code, ...data },
      update: data,
    });
    serviceIds.set(s.code, row.id);

    // Required skills: replace the set so removed skills disappear on re-seed.
    await prisma.serviceRequiredSkill.deleteMany({ where: { serviceId: row.id } });
    await prisma.serviceRequiredSkill.createMany({
      data: s.skills.map((code) => {
        const skillId = skillIds.get(code);
        if (!skillId) throw new Error(`Unknown skill ${code}`);
        return { serviceId: row.id, skillId };
      }),
    });
  }
  return serviceIds;
};

const seedPrices = async (serviceIds: Map<string, string>, zoneId: string): Promise<number> => {
  let count = 0;
  for (const s of services) {
    const serviceId = serviceIds.get(s.code);
    if (!serviceId) throw new Error(`Missing service ${s.code}`);
    for (const vehicleType of Object.values(VehicleType)) {
      const p = s.prices[vehicleType];
      const data = {
        visitFee: rs(p.visitFee),
        labourMin: rs(p.labourMin),
        labourMax: rs(p.labourMax),
        perKmFee: rs(p.perKmFee ?? 0),
        commissionPct: 0, // subscription model: no commission
      };
      await prisma.servicePrice.upsert({
        where: { serviceId_zoneId_vehicleType: { serviceId, zoneId, vehicleType } },
        create: { serviceId, zoneId, vehicleType, ...data },
        update: data,
      });
      count += 1;
    }
  }
  return count;
};

/** The one mechanic plan: ₹799 for 30 days (also inserted by the migration). */
const seedPlan = async (): Promise<void> => {
  const data = { name: 'Garage Pro monthly', price: rs(799), periodDays: 30, isActive: true };
  await prisma.subscriptionPlan.upsert({
    where: { code: 'monthly' },
    create: { code: 'monthly', ...data },
    update: data,
  });
};

const seedSuperAdmin = async (): Promise<string> => {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@garage.local';
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error(
      'Set SEED_ADMIN_PASSWORD (at least 12 characters) in apps/api/.env before seeding',
    );
  }
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (existing) return email; // never overwrite a password that may have been changed since
  await prisma.adminUser.create({
    data: {
      email,
      name: 'Super admin',
      role: 'super_admin',
      passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
    },
  });
  return email;
};

const main = async (): Promise<void> => {
  const serviceIds = await seedCatalogue();

  const zoneId = await upsertZone(prisma, {
    city: 'Surat',
    name: 'Surat City',
    boundary: suratBoundary,
    matchRadiusM: 5000,
    maxRadiusM: 15000,
  });
  const hit = await findZoneForPoint(prisma, suratCentre);
  if (hit?.id !== zoneId)
    throw new Error('Surat zone does not cover the city centre; check the boundary');

  const priceRows = await seedPrices(serviceIds, zoneId);
  await seedPlan();
  const adminEmail = await seedSuperAdmin();

  // eslint-disable-next-line no-console -- CLI script: the summary line is its output
  console.log(
    `Seeded ${skills.length} skills, ${equipment.length} equipment, ${services.length} services, ` +
      `1 zone (Surat City), ${priceRows} service prices, the ₹799 monthly plan, super_admin ${adminEmail}`,
  );
};

try {
  await main();
} finally {
  await prisma.$disconnect();
}
