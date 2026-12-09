import { JobStatus, rupees, type VehicleType } from '@garage/shared-types';
import {
  AREAS,
  daysAgo,
  FIRST,
  int,
  LAST,
  minutesAgo,
  phone,
  pick,
  point,
  rng,
  ZONES,
} from './seed';
import type {
  AdminUser,
  CampaignRow,
  CustomerRow,
  MechanicRow,
  OfferRow,
  OpsJob,
  PaymentRow,
  PayoutRow,
  PriceRow,
  RefundRow,
  ReviewRow,
  TicketRow,
  ZoneRow,
} from './types';

const r = rng(42);
const fullName = () => `${pick(r, FIRST)} ${pick(r, LAST)}`;

export const SERVICES = [
  { code: 'tyre_puncture', name: 'Tyre puncture', base: 199 },
  { code: 'battery_jumpstart', name: 'Battery jumpstart', base: 249 },
  { code: 'towing', name: 'Towing', base: 799 },
  { code: 'fuel_delivery', name: 'Fuel delivery', base: 149 },
  { code: 'general_breakdown', name: 'General breakdown', base: 299 },
] as const;
const VEHICLE_TYPES: VehicleType[] = ['2W', '4W', 'commercial'];
const SKILLS = ['Tyre repair', 'Battery', 'Engine diagnosis', 'Towing', 'Fuel delivery'];

// ── Customers ────────────────────────────────────────────────────────────────
export const customers: CustomerRow[] = Array.from({ length: 28 }, (_, i) => {
  const name = i === 0 ? 'Riya Patel' : fullName();
  const jobs = int(r, 0, 14);
  return {
    id: `cus-${100 + i}`,
    name,
    phone: phone(r),
    email: r() > 0.4 ? `${name.split(' ')[0]!.toLowerCase()}${i}@example.com` : null,
    jobs,
    spent: rupees(jobs * int(r, 250, 900)),
    rating: +(3.8 + r() * 1.2).toFixed(1),
    status: r() > 0.93 ? 'blocked' : 'active',
    joinedAt: daysAgo(int(r, 3, 240)),
    vehicles: int(r, 1, 3),
  };
});

// ── Mechanics ────────────────────────────────────────────────────────────────
const KYC_CYCLE = [
  'approved',
  'approved',
  'approved',
  'submitted',
  'approved',
  'rejected',
  'approved',
  'submitted',
  'pending',
  'approved',
  'suspended',
] as const;

export const mechanics: MechanicRow[] = Array.from({ length: 22 }, (_, i) => {
  const kycStatus = i === 0 ? 'approved' : KYC_CYCLE[i % KYC_CYCLE.length]!;
  const approved = kycStatus === 'approved';
  const online = approved && r() > 0.35;
  const docStatus =
    kycStatus === 'approved' ? 'approved' : kycStatus === 'rejected' ? 'rejected' : 'pending';
  return {
    id: `mec-${200 + i}`,
    name: i === 0 ? 'Imran Shaikh' : fullName(),
    phone: phone(r),
    zone: pick(r, ZONES),
    kycStatus,
    isOnline: online,
    location: online ? point(r) : null,
    rating: approved ? +(4 + r()).toFixed(1) : 0,
    jobs: approved ? int(r, 12, 420) : 0,
    acceptance: approved ? +(0.7 + r() * 0.29).toFixed(2) : 0,
    cashOwed: approved ? rupees(int(r, 0, 9) * 37) : 0,
    skills: SKILLS.filter(() => r() > 0.45)
      .concat(SKILLS[i % SKILLS.length]!)
      .filter((v, k, a) => a.indexOf(v) === k),
    vehicleTypes: VEHICLE_TYPES.filter(() => r() > 0.3)
      .concat('2W')
      .filter((v, k, a) => a.indexOf(v) === k),
    joinedAt: daysAgo(int(r, 1, 300)),
    documents: [
      { type: 'Aadhaar card', last4: String(int(r, 1000, 9999)), status: docStatus },
      {
        type: 'Driving licence',
        last4: String(int(r, 1000, 9999)),
        status: docStatus,
        ...(kycStatus === 'rejected'
          ? { reason: 'Photo is blurry. Please upload a clearer picture.' }
          : {}),
      },
      { type: 'Selfie', last4: null, status: docStatus === 'rejected' ? 'approved' : docStatus },
    ],
  };
});

export const kycQueue = mechanics.filter(
  (m) => m.kycStatus === 'submitted' || m.kycStatus === 'pending',
);

// ── Jobs (live ops + history) ────────────────────────────────────────────────
const LIVE: JobStatus[] = [
  JobStatus.Searching,
  JobStatus.Searching,
  JobStatus.Accepted,
  JobStatus.Accepted,
  JobStatus.Arrived,
  JobStatus.InDiagnosis,
  JobStatus.QuotePending,
  JobStatus.InProgress,
  JobStatus.InProgress,
  JobStatus.Completed,
  JobStatus.Escalated,
];
const DONE: JobStatus[] = [
  JobStatus.Paid,
  JobStatus.Paid,
  JobStatus.Paid,
  JobStatus.Cancelled,
  JobStatus.NoMechanic,
];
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
const onlineMechanics = mechanics.filter((m) => m.isOnline);

function makeJob(i: number, status: JobStatus, ageMinutes: number): OpsJob {
  const service = pick(r, SERVICES);
  const assigned = !([JobStatus.Searching, JobStatus.NoMechanic] as JobStatus[]).includes(status);
  const path =
    status === JobStatus.Cancelled
      ? [JobStatus.Searching, JobStatus.Accepted, JobStatus.Cancelled]
      : status === JobStatus.NoMechanic
        ? [JobStatus.Searching, JobStatus.NoMechanic]
        : status === JobStatus.Escalated
          ? [
              JobStatus.Searching,
              JobStatus.Accepted,
              JobStatus.Arrived,
              JobStatus.InDiagnosis,
              JobStatus.Escalated,
            ]
          : FLOW.slice(0, FLOW.indexOf(status) + 1);
  const step = Math.max(1, Math.floor(ageMinutes / path.length));
  const estimate = rupees(service.base + int(r, 100, 350));
  return {
    id: `job-${1000 + i}`,
    code: `GRG-${(46000 + i * 37).toString(36).toUpperCase()}`,
    status,
    service: service.name,
    vehicleType: pick(r, VEHICLE_TYPES),
    customer: pick(r, customers).name,
    mechanic: assigned ? pick(r, onlineMechanics.length ? onlineMechanics : mechanics).name : null,
    zone: pick(r, ZONES),
    pickup: `${pick(r, AREAS)}, Surat`,
    location: point(r),
    estimate,
    final: ([JobStatus.InProgress, JobStatus.Completed, JobStatus.Paid] as JobStatus[]).includes(
      status,
    )
      ? estimate + rupees(int(r, 0, 250))
      : null,
    createdAt: minutesAgo(ageMinutes),
    ageMinutes,
    isSos: i % 13 === 4,
    events: path.map((to, k) => ({
      at: minutesAgo(ageMinutes - k * step),
      to,
      actor:
        k === 0
          ? 'customer'
          : to === JobStatus.Cancelled
            ? 'customer'
            : to === JobStatus.NoMechanic
              ? 'system'
              : 'mechanic',
      ...(to === JobStatus.Cancelled ? { note: 'Customer: found help nearby' } : {}),
    })),
  };
}

export const liveJobs: OpsJob[] = LIVE.map((s, i) => makeJob(i, s, int(r, 2, 70)));
export const pastJobs: OpsJob[] = Array.from({ length: 40 }, (_, i) =>
  makeJob(100 + i, pick(r, DONE), int(r, 90, 60 * 24 * 14)),
);
export const allJobs = [...liveJobs, ...pastJobs];

// ── Catalogue & pricing ──────────────────────────────────────────────────────
const scale: Record<VehicleType, number> = { '2W': 1, '4W': 1.6, commercial: 2.2 };
export const prices: PriceRow[] = SERVICES.flatMap((s) =>
  VEHICLE_TYPES.map((vt) => ({
    id: `price-${s.code}-${vt}`,
    service: s.name,
    zone: 'Surat (all)',
    vehicleType: vt,
    visitFee: rupees(Math.round(s.base * scale[vt])),
    labourMin: rupees(Math.round(100 * scale[vt])),
    labourMax: rupees(Math.round(350 * scale[vt])),
    perKm:
      s.code === 'towing'
        ? rupees(Math.round(25 * scale[vt]))
        : s.code === 'fuel_delivery'
          ? rupees(8)
          : 0,
    commissionPct: s.code === 'towing' ? 12 : 15,
  })),
);

export const zones: ZoneRow[] = [
  {
    id: 'zone-west',
    name: 'Surat West',
    city: 'Surat',
    active: true,
    matchRadiusM: 5000,
    maxRadiusM: 15000,
    onlineMechanics: 6,
    polygon: [
      { lat: 21.235, lng: 72.765 },
      { lat: 21.235, lng: 72.815 },
      { lat: 21.165, lng: 72.82 },
      { lat: 21.15, lng: 72.77 },
    ],
  },
  {
    id: 'zone-south',
    name: 'Surat South',
    city: 'Surat',
    active: true,
    matchRadiusM: 5000,
    maxRadiusM: 15000,
    onlineMechanics: 4,
    polygon: [
      { lat: 21.165, lng: 72.77 },
      { lat: 21.165, lng: 72.86 },
      { lat: 21.12, lng: 72.86 },
      { lat: 21.12, lng: 72.765 },
    ],
  },
  {
    id: 'zone-east',
    name: 'Surat East',
    city: 'Surat',
    active: false,
    matchRadiusM: 6000,
    maxRadiusM: 18000,
    onlineMechanics: 2,
    polygon: [
      { lat: 21.235, lng: 72.82 },
      { lat: 21.235, lng: 72.9 },
      { lat: 21.165, lng: 72.9 },
      { lat: 21.165, lng: 72.825 },
    ],
  },
];

// ── Money ────────────────────────────────────────────────────────────────────
const METHODS: PaymentRow['method'][] = [
  'upi',
  'upi',
  'upi',
  'card',
  'cash',
  'cash',
  'netbanking',
  'wallet',
];
export const payments: PaymentRow[] = pastJobs
  .filter((j) => j.final || j.status === JobStatus.Paid)
  .map((j, i) => {
    const method = pick(r, METHODS);
    const failed = i % 11 === 5;
    return {
      id: `pay-${3000 + i}`,
      jobCode: j.code,
      customer: j.customer,
      method,
      amount: j.final ?? j.estimate,
      status: failed
        ? 'failed'
        : method === 'cash'
          ? 'cash_confirmed'
          : i % 17 === 3
            ? 'refunded'
            : 'captured',
      gatewayId: method === 'cash' ? null : `pay_${(9_000_000 + i * 7919).toString(36)}`,
      at: j.events[j.events.length - 1]!.at,
    };
  });

export const payouts: PayoutRow[] = mechanics
  .filter((m) => m.kycStatus === 'approved')
  .flatMap((m, i) =>
    [0, 1].map((w) => {
      const gross = rupees(int(r, 3500, 11000));
      const cashAdjusted = rupees(int(r, 0, 400));
      return {
        id: `po-${m.id}-${w}`,
        mechanic: m.name,
        period: w === 0 ? '1 Dec – 7 Dec' : '24 Nov – 30 Nov',
        gross,
        cashAdjusted,
        net: Math.round(gross * 0.85) - cashAdjusted,
        status: w === 1 ? 'paid' : i % 5 === 2 ? 'failed' : i % 3 === 0 ? 'processing' : 'pending',
      };
    }),
  );

export const refunds: RefundRow[] = payments.slice(0, 6).map((p, i) => ({
  id: `ref-${500 + i}`,
  paymentId: p.id,
  jobCode: p.jobCode,
  customer: p.customer,
  amount: i % 2 ? p.amount : Math.round(p.amount / 2),
  reason: [
    'Overcharged for parts',
    'Mechanic did not fix the issue',
    'Charged twice',
    'Job cancelled after payment',
    'Quote dispute',
    'Late arrival',
  ][i]!,
  status: (['requested', 'processing', 'refunded', 'rejected', 'requested', 'refunded'] as const)[
    i
  ]!,
  at: daysAgo(i + 0.3),
}));

// ── Engagement ───────────────────────────────────────────────────────────────
const SUBJECTS: [TicketRow['category'], string][] = [
  ['quote_dispute', 'Quote went up from ₹449 to ₹890'],
  ['safety', 'Mechanic was rude and unsafe on highway'],
  ['payment', 'UPI debited but job shows unpaid'],
  ['refund', 'Need refund, issue not fixed'],
  ['complaint', 'Mechanic arrived 40 minutes late'],
  ['other', 'How do I change my phone number?'],
  ['payment', 'Payout not received this week'],
  ['complaint', 'Customer was not at the location'],
];
export const tickets: TicketRow[] = SUBJECTS.map(([category, subject], i) => ({
  id: `tkt-${700 + i}`,
  subject,
  category,
  priority:
    category === 'safety'
      ? 'urgent'
      : category === 'payment'
        ? 'high'
        : i % 3 === 0
          ? 'normal'
          : 'low',
  status: (
    ['open', 'open', 'in_progress', 'open', 'resolved', 'closed', 'in_progress', 'open'] as const
  )[i]!,
  raisedBy: i === 6 || i === 7 ? pick(r, mechanics).name : pick(r, customers).name,
  role: i === 6 || i === 7 ? 'mechanic' : 'customer',
  jobCode: i === 5 ? null : pick(r, pastJobs).code,
  assignedTo: i % 2 ? 'Support · Nirav' : null,
  at: minutesAgo(int(r, 10, 60 * 30)),
}));

const COMMENTS = [
  'Fixed my battery in 10 minutes. Very professional.',
  'Fair price, explained everything.',
  null,
  'Arrived late and charged extra for parts.',
  'Great service on the highway at night!',
  null,
  'Mechanic was polite.',
  'Problem came back the next day.',
];
export const reviews: ReviewRow[] = pastJobs
  .filter((j) => j.status === JobStatus.Paid)
  .slice(0, 16)
  .map((j, i) => {
    const comment = COMMENTS[i % COMMENTS.length] ?? null;
    const rating =
      comment?.includes('late') || comment?.includes('came back') ? int(r, 1, 3) : int(r, 4, 5);
    return {
      id: `rev-${800 + i}`,
      jobCode: j.code,
      from: j.customer,
      to: j.mechanic ?? '—',
      rating,
      comment,
      tags:
        rating >= 4
          ? ['On time', 'Polite'].slice(0, int(r, 1, 2))
          : ['Late', 'Overcharged'].slice(0, int(r, 1, 2)),
      flagged: rating <= 2,
      at: j.events[j.events.length - 1]!.at,
    };
  });

export const offers: OfferRow[] = [
  {
    id: 'of-1',
    code: 'FIRST50',
    title: '50% off first booking',
    type: 'percent',
    value: 50,
    maxDiscount: rupees(150),
    uses: 412,
    limit: null,
    active: true,
    validUntil: daysAgo(-30),
  },
  {
    id: 'of-2',
    code: 'RAIN100',
    title: 'Flat ₹100 off towing',
    type: 'flat',
    value: rupees(100),
    maxDiscount: null,
    uses: 88,
    limit: 500,
    active: true,
    validUntil: daysAgo(-6),
  },
  {
    id: 'of-3',
    code: 'BATTERY20',
    title: '20% off battery jumpstart',
    type: 'percent',
    value: 20,
    maxDiscount: rupees(80),
    uses: 131,
    limit: 1000,
    active: true,
    validUntil: daysAgo(-14),
  },
  {
    id: 'of-4',
    code: 'DIWALI150',
    title: 'Diwali flat ₹150',
    type: 'flat',
    value: rupees(150),
    maxDiscount: null,
    uses: 960,
    limit: 1000,
    active: false,
    validUntil: daysAgo(40),
  },
];

export const campaigns: CampaignRow[] = [
  {
    id: 'cmp-1',
    title: 'Monsoon towing offer',
    channel: 'push',
    audience: 'All customers · Surat',
    status: 'sent',
    sent: 18420,
    opened: 3110,
    at: daysAgo(6),
  },
  {
    id: 'cmp-2',
    title: 'Go online this weekend: 1.2× earnings',
    channel: 'whatsapp',
    audience: 'Approved mechanics',
    status: 'scheduled',
    sent: 0,
    opened: 0,
    at: daysAgo(-2),
  },
  {
    id: 'cmp-3',
    title: 'Battery check before winter',
    channel: 'sms',
    audience: 'Customers with 4W',
    status: 'draft',
    sent: 0,
    opened: 0,
    at: daysAgo(0),
  },
];

// ── Reports ──────────────────────────────────────────────────────────────────
export const dailyStats = Array.from({ length: 14 }, (_, i) => {
  const jobs = int(r, 38, 92);
  return {
    date: daysAgo(13 - i).slice(0, 10),
    jobs,
    gmv: rupees(jobs * int(r, 420, 640)),
    commission: rupees(Math.round(jobs * int(r, 420, 640) * 0.15)),
    avgEtaMin: int(r, 9, 19),
    cancelRate: +(0.04 + r() * 0.08).toFixed(3),
  };
});

// ── Admins ───────────────────────────────────────────────────────────────────
export const admins: AdminUser[] = [
  {
    id: 'adm-1',
    name: 'Founder Admin',
    email: 'founder@garage.app',
    role: 'super_admin',
    active: true,
    lastLogin: minutesAgo(5),
  },
  {
    id: 'adm-2',
    name: 'Nirav Joshi',
    email: 'nirav@garage.app',
    role: 'support',
    active: true,
    lastLogin: minutesAgo(40),
  },
  {
    id: 'adm-3',
    name: 'Hiral Shah',
    email: 'hiral@garage.app',
    role: 'ops',
    active: true,
    lastLogin: daysAgo(1),
  },
  {
    id: 'adm-4',
    name: 'Ketan Modi',
    email: 'ketan@garage.app',
    role: 'finance',
    active: true,
    lastLogin: daysAgo(2),
  },
  {
    id: 'adm-5',
    name: 'Old Ops Account',
    email: 'ops2@garage.app',
    role: 'ops',
    active: false,
    lastLogin: daysAgo(60),
  },
];
