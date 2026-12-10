import type { ActorType, Job, JobStatus, PaymentMethod, ServiceCode } from '@garage/shared-types';
import type { Prisma } from '../../generated/prisma/client.js';

const VT = { two_w: '2W', four_w: '4W', commercial: 'commercial' } as const;

export const jobInclude = {
  service: { select: { id: true, code: true, name: true } },
  vehicle: { select: { id: true, type: true, brand: true, model: true, plateNumber: true } },
  customer: { select: { id: true, name: true, phone: true } },
  statusEvents: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.JobInclude;

export type JobRow = Prisma.JobGetPayload<{ include: typeof jobInclude }>;

/** Masked for the other party: +91 98••••••10. */
export const maskPhone = (phone: string | null) =>
  phone ? `${phone.slice(0, 5)}••••••${phone.slice(-2)}` : '';

export function toJob(
  j: JobRow,
  points: { pickup: { lat: number; lng: number }; drop: { lat: number; lng: number } | null },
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
    mechanic: null, // assigned in P2.3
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
    startOtp: null, // issued on arrival (P2.5)
    etaMinutes: null,
    distanceM: null,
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
