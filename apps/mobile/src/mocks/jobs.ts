import {
  type Job,
  type JobOffer,
  JobStatus,
  type JobStatusEvent,
  rupees,
} from '@garage/shared-types';
import { services } from './catalogue';
import { addresses, customerUser, vehicles } from './customer';
import { mechanics } from './mechanics';
import { daysAgo, minutesAgo, minutesFromNow } from './time';

const [tyre, battery, towing, fuel, breakdown] = services as [
  (typeof services)[number],
  (typeof services)[number],
  (typeof services)[number],
  (typeof services)[number],
  (typeof services)[number],
];
const [activa, swift] = vehicles as [(typeof vehicles)[number], (typeof vehicles)[number]];
const [home, work] = addresses as [(typeof addresses)[number], (typeof addresses)[number]];
const [imran] = mechanics as [(typeof mechanics)[number]];

/** The happy-path order statuses walk through. */
const FLOW: JobStatus[] = [
  JobStatus.Searching,
  JobStatus.Accepted,
  JobStatus.Arrived,
  JobStatus.InDiagnosis,
  JobStatus.QuotePending,
  JobStatus.InProgress,
  JobStatus.Completed,
  JobStatus.Paid,
];

function eventsUpTo(status: JobStatus, startedMinutesAgo: number): JobStatusEvent[] {
  const terminal: JobStatus[] = [JobStatus.Cancelled, JobStatus.NoMechanic, JobStatus.Escalated];
  const path = terminal.includes(status)
    ? [
        JobStatus.Searching,
        ...(status === JobStatus.Escalated
          ? [JobStatus.Accepted, JobStatus.Arrived, JobStatus.InDiagnosis]
          : []),
        status,
      ]
    : FLOW.slice(0, FLOW.indexOf(status) + 1);
  const step = Math.max(1, Math.floor(startedMinutesAgo / path.length));
  return path.map((to, i) => ({
    from: i === 0 ? null : (path[i - 1] ?? null),
    to,
    actor:
      i === 0
        ? 'customer'
        : to === JobStatus.QuotePending || to === JobStatus.Arrived
          ? 'mechanic'
          : 'system',
    note: to === JobStatus.Cancelled ? 'Cancelled by customer: found help nearby' : null,
    at: minutesAgo(startedMinutesAgo - i * step),
  }));
}

const assigned = (s: JobStatus) =>
  !([JobStatus.Searching, JobStatus.NoMechanic, JobStatus.Cancelled] as JobStatus[]).includes(s);

function makeJob(status: JobStatus, n: number, overrides: Partial<Job> = {}): Job {
  const started = overrides.createdAt ? 0 : 20 + n * 3;
  const isFinal = (
    [JobStatus.InProgress, JobStatus.Completed, JobStatus.Paid] as JobStatus[]
  ).includes(status);
  return {
    id: `job-${status}`,
    code: `GRG-${(24 + n).toString(36).toUpperCase()}A7K`,
    status,
    service: { id: tyre.id, code: tyre.code, name: tyre.name },
    vehicle: {
      id: activa.id,
      type: activa.type,
      brand: activa.brand,
      model: activa.model,
      plateNumber: activa.plateNumber,
    },
    customer: {
      id: customerUser.id,
      name: customerUser.name ?? 'Customer',
      maskedPhone: '+91 80470 55501',
    },
    mechanic: assigned(status) ? imran : null,
    issueText: 'Rear tyre went flat near the signal. No spare.',
    pickup: { address: home.addressLine, location: home.location },
    drop: null,
    estimateMin: rupees(199),
    estimateMax: rupees(449),
    finalAmount: isFinal ? rupees(549) : null,
    paymentMethod: status === JobStatus.Paid ? 'online' : null,
    startOtp: status === JobStatus.Accepted || status === JobStatus.Arrived ? '4721' : null,
    etaMinutes: status === JobStatus.Accepted ? 8 : null,
    distanceM: status === JobStatus.Accepted ? 2300 : null,
    isSos: false,
    parentJobId: null,
    createdAt: minutesAgo(started),
    events: eventsUpTo(status, started),
    ...overrides,
  };
}

/** One job in every status, keyed by status (dev menu + screens). */
export const jobsByStatus: Record<JobStatus, Job> = {
  searching: makeJob(JobStatus.Searching, 0),
  no_mechanic: makeJob(JobStatus.NoMechanic, 1, {
    service: { id: towing.id, code: towing.code, name: towing.name },
    drop: { address: work.addressLine, location: work.location },
  }),
  accepted: makeJob(JobStatus.Accepted, 2),
  arrived: makeJob(JobStatus.Arrived, 3),
  in_diagnosis: makeJob(JobStatus.InDiagnosis, 4),
  quote_pending: makeJob(JobStatus.QuotePending, 5),
  in_progress: makeJob(JobStatus.InProgress, 6),
  completed: makeJob(JobStatus.Completed, 7),
  paid: makeJob(JobStatus.Paid, 8, {
    service: { id: battery.id, code: battery.code, name: battery.name },
    vehicle: {
      id: swift.id,
      type: swift.type,
      brand: swift.brand,
      model: swift.model,
      plateNumber: swift.plateNumber,
    },
    issueText: 'Car won’t start, clicking sound.',
    finalAmount: rupees(649),
    createdAt: daysAgo(3),
  }),
  cancelled: makeJob(JobStatus.Cancelled, 9, {
    service: { id: fuel.id, code: fuel.code, name: fuel.name },
    createdAt: daysAgo(9),
  }),
  escalated: makeJob(JobStatus.Escalated, 10, {
    service: { id: breakdown.id, code: breakdown.code, name: breakdown.name },
    issueText: 'Engine overheating, smoke from bonnet.',
  }),
};

/** Past jobs for booking history (customer) and job history (mechanic). */
export const jobHistory: Job[] = [
  jobsByStatus.paid,
  jobsByStatus.cancelled,
  makeJob(JobStatus.Paid, 11, {
    id: 'job-paid-2',
    service: { id: fuel.id, code: fuel.code, name: fuel.name },
    finalAmount: rupees(420),
    paymentMethod: 'cash',
    createdAt: daysAgo(15),
  }),
  makeJob(JobStatus.Paid, 12, {
    id: 'job-paid-3',
    service: { id: tyre.id, code: tyre.code, name: tyre.name },
    finalAmount: rupees(299),
    createdAt: daysAgo(30),
  }),
];

export const allJobs: Job[] = [...Object.values(jobsByStatus), ...jobHistory.slice(2)];

/** Incoming offer for the mechanic popup (45 s countdown). */
export const incomingOffer: JobOffer = {
  id: 'offer-1',
  job: {
    id: 'job-offer-1',
    code: 'GRG-9XQ2M',
    service: { id: battery.id, code: battery.code, name: battery.name },
    vehicle: {
      id: swift.id,
      type: swift.type,
      brand: swift.brand,
      model: swift.model,
      plateNumber: swift.plateNumber,
    },
    pickup: {
      address: 'Vesu Main Road, near VR Mall, Surat 395007',
      location: { lat: 21.1418, lng: 72.7709 },
    },
    issueText: 'Battery dead, clicking sound.',
  },
  distanceM: 1800,
  estEarning: rupees(312),
  photoUrls: [],
  sentAt: minutesAgo(0),
  expiresAt: minutesFromNow(0.75),
};
