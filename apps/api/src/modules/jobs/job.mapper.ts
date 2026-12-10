import type { ActorType, Job, JobStatus, PaymentMethod, ServiceCode } from '@garage/shared-types';
import type { Prisma } from '../../generated/prisma/client.js';

const VT = { two_w: '2W', four_w: '4W', commercial: 'commercial' } as const;

export const jobInclude = {
  service: { select: { id: true, code: true, name: true } },
  vehicle: { select: { id: true, type: true, brand: true, model: true, plateNumber: true } },
  customer: { select: { id: true, name: true, phone: true } },
  mechanic: {
    select: {
      id: true,
      name: true,
      phone: true,
      mechanicProfile: { select: { ratingAvg: true, ratingCount: true, jobsCompleted: true } },
    },
  },
  statusEvents: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.JobInclude;

export type JobRow = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

/** Masked for the other party: +91 98••••••10. */
export const maskPhone = (phone: string | null) =>
  phone ? `${phone.slice(0, 5)}••••••${phone.slice(-2)}` : '';

function priceBasis(raw: Prisma.JsonValue): Job['priceBasis'] {
  const snap = raw as {
    visitFee?: unknown;
    surcharges?: { id: string; type: string; min: number; max: number }[];
  } | null;
  if (!snap || typeof snap.visitFee !== 'number') return null;
  return {
    visitFee: snap.visitFee,
    surcharges: (snap.surcharges ?? []).map(({ id, type, min, max }) => ({ id, type, min, max })),
  };
}

/** Fields only some viewers get (the start code is for the customer only). */
export type JobExtras = Partial<
  Pick<Job, 'startOtp' | 'etaMinutes' | 'distanceM' | 'mechanicLocation'>
>;

export function toJob(
  j: JobRow,
  points: { pickup: { lat: number; lng: number }; drop: { lat: number; lng: number } | null },
  extras: JobExtras = {},
): Job {
  return {
    id: j.id,
    code: j.code,
    status: j.status as JobStatus,
    service: { id: j.service.id, code: j.service.code as ServiceCode, name: j.service.name },
    vehicle: {
      id: j.vehicle.id,
      type: VT[j.vehicle.type],
      brand: j.vehicle.brand,
      model: j.vehicle.model,
      plateNumber: j.vehicle.plateNumber,
    },
    customer: {
      id: j.customer.id,
      name: j.customer.name ?? '',
      maskedPhone: maskPhone(j.customer.phone),
    },
    mechanic: j.mechanic
      ? {
          id: j.mechanic.id,
          name: j.mechanic.name ?? '',
          avatarUrl: null, // signed photo link comes with the tracking screens (P2.5)
          ratingAvg: Number(j.mechanic.mechanicProfile?.ratingAvg ?? 0),
          ratingCount: j.mechanic.mechanicProfile?.ratingCount ?? 0,
          jobsCompleted: j.mechanic.mechanicProfile?.jobsCompleted ?? 0,
          vehicleNumber: null,
          maskedPhone: maskPhone(j.mechanic.phone),
        }
      : null,
    issueText: j.issueText,
    pickup: {
      address: j.pickupAddress ?? '',
      location: { lat: points.pickup.lat, lng: points.pickup.lng },
    },
    drop: points.drop
      ? { address: j.dropAddress ?? '', location: { lat: points.drop.lat, lng: points.drop.lng } }
      : null,
    estimateMin: Number(j.estimateMin ?? 0),
    estimateMax: Number(j.estimateMax ?? 0),
    finalAmount: j.finalAmount === null ? null : Number(j.finalAmount),
    paymentMethod: (j.paymentMethod as PaymentMethod | null) ?? null,
    startOtp: extras.startOtp ?? null,
    etaMinutes: extras.etaMinutes ?? null,
    distanceM: extras.distanceM ?? null,
    mechanicLocation: extras.mechanicLocation ?? null,
    diagnosisNotes: j.diagnosisNotes,
    priceBasis: priceBasis(j.priceSnapshot),
    isSos: j.isSos === true,
    parentJobId: j.parentJobId,
    createdAt: j.createdAt.toISOString(),
    events: j.statusEvents.map((e) => ({
      from: (e.fromStatus as JobStatus | null) ?? null,
      to: e.toStatus as JobStatus,
      actor: (e.actorType as ActorType | null) ?? 'system',
      note: e.note,
      at: e.createdAt.toISOString(),
    })),
  };
}
