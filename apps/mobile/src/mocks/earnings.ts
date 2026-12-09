import { type EarningsSummary, type LedgerEntry, type Payout, rupees } from '@garage/shared-types';
import { daysAgo, minutesAgo } from './time';

const day = (n: number) => daysAgo(n).slice(0, 10);

export const earningsToday: EarningsSummary = {
  period: 'day',
  gross: rupees(1840),
  commission: rupees(276),
  net: rupees(1564),
  jobs: 4,
  cashOwed: rupees(186),
  byDay: [{ date: day(0), net: rupees(1564), jobs: 4 }],
};

export const earningsWeek: EarningsSummary = {
  period: 'week',
  gross: rupees(9420),
  commission: rupees(1413),
  net: rupees(8007),
  jobs: 21,
  cashOwed: rupees(186),
  byDay: [6, 5, 4, 3, 2, 1, 0].map((n, i) => ({
    date: day(n),
    net: rupees([980, 1320, 0, 1450, 1210, 1483, 1564][i] ?? 0),
    jobs: [3, 3, 0, 4, 3, 4, 4][i] ?? 0,
  })),
};

export const ledger: LedgerEntry[] = [
  {
    id: 'le-1',
    jobId: 'job-paid',
    jobCode: 'GRG-WA7K',
    entryType: 'job_earning',
    amount: rupees(649),
    createdAt: minutesAgo(90),
  },
  {
    id: 'le-2',
    jobId: 'job-paid',
    jobCode: 'GRG-WA7K',
    entryType: 'commission',
    amount: -rupees(97),
    createdAt: minutesAgo(90),
  },
  {
    id: 'le-3',
    jobId: 'job-paid-2',
    jobCode: 'GRG-ZA7K',
    entryType: 'cash_commission_due',
    amount: -rupees(63),
    createdAt: minutesAgo(300),
  },
  {
    id: 'le-4',
    jobId: null,
    jobCode: null,
    entryType: 'payout',
    amount: -rupees(6450),
    createdAt: daysAgo(2),
  },
];

export const payouts: Payout[] = [
  {
    id: 'po-1',
    periodStart: day(14),
    periodEnd: day(8),
    gross: rupees(7800),
    cashCommissionAdjusted: rupees(240),
    net: rupees(6450),
    status: 'paid',
    paidAt: daysAgo(2),
  },
  {
    id: 'po-2',
    periodStart: day(7),
    periodEnd: day(1),
    gross: rupees(9420),
    cashCommissionAdjusted: rupees(186),
    net: rupees(7821),
    status: 'pending',
    paidAt: null,
  },
];
