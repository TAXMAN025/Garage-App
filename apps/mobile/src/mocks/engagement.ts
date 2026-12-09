import { type AppNotification, type Offer, type Review, rupees } from '@garage/shared-types';
import { daysAgo, minutesAgo } from './time';

export const customerNotifications: AppNotification[] = [
  {
    id: 'n-1',
    title: 'Mechanic on the way',
    body: 'Imran is 8 min away. Share code 4721 when he arrives.',
    data: { jobId: 'job-accepted' },
    readAt: null,
    createdAt: minutesAgo(2),
  },
  {
    id: 'n-2',
    title: 'Revised quote',
    body: 'Imran sent a revised quote of ₹549. Review and approve.',
    data: { jobId: 'job-quote_pending' },
    readAt: null,
    createdAt: minutesAgo(25),
  },
  {
    id: 'n-3',
    title: 'Payment received',
    body: '₹649 paid for GRG-WA7K. Invoice is ready.',
    data: { jobId: 'job-paid' },
    readAt: daysAgo(3),
    createdAt: daysAgo(3),
  },
  {
    id: 'n-4',
    title: 'Monsoon offer',
    body: 'Flat ₹100 off towing this week with code RAIN100.',
    data: null,
    readAt: daysAgo(5),
    createdAt: daysAgo(6),
  },
];

export const mechanicNotifications: AppNotification[] = [
  {
    id: 'mn-1',
    title: 'Payout scheduled',
    body: '₹7,821 will reach your bank by Friday.',
    data: null,
    readAt: null,
    createdAt: minutesAgo(40),
  },
  {
    id: 'mn-2',
    title: 'Quote approved',
    body: 'Customer approved ₹549 for GRG-RA7K. Start the work.',
    data: { jobId: 'job-in_progress' },
    readAt: daysAgo(1),
    createdAt: daysAgo(1),
  },
  {
    id: 'mn-3',
    title: 'Document approved',
    body: 'Your driving licence was verified.',
    data: null,
    readAt: daysAgo(20),
    createdAt: daysAgo(20),
  },
];

export const offers: Offer[] = [
  {
    id: 'of-1',
    code: 'FIRST50',
    title: '50% off your first booking',
    description: 'Up to ₹150 off labour on your first job.',
    discountType: 'percent',
    value: 50,
    maxDiscount: rupees(150),
    minOrder: null,
    validUntil: daysAgo(-30),
  },
  {
    id: 'of-2',
    code: 'RAIN100',
    title: 'Flat ₹100 off towing',
    description: 'Monsoon special on any towing job.',
    discountType: 'flat',
    value: rupees(100),
    maxDiscount: null,
    minOrder: rupees(799),
    validUntil: daysAgo(-6),
  },
  {
    id: 'of-3',
    code: 'BATTERY20',
    title: '20% off battery jumpstart',
    description: 'Valid on 2W and 4W.',
    discountType: 'percent',
    value: 20,
    maxDiscount: rupees(80),
    minOrder: null,
    validUntil: daysAgo(-14),
  },
];

export const mechanicReviews: Review[] = [
  {
    id: 'r-1',
    jobId: 'job-paid',
    rating: 5,
    tags: ['On time', 'Polite'],
    comment: 'Fixed my battery in 10 minutes. Very professional.',
    reviewerName: 'Riya P.',
    createdAt: daysAgo(3),
  },
  {
    id: 'r-2',
    jobId: 'job-paid-2',
    rating: 4,
    tags: ['Fair price'],
    comment: null,
    reviewerName: 'Arjun M.',
    createdAt: daysAgo(15),
  },
  {
    id: 'r-3',
    jobId: 'job-paid-3',
    rating: 5,
    tags: ['Explained clearly', 'Clean work'],
    comment: 'Explained the problem clearly before starting.',
    reviewerName: 'Neha S.',
    createdAt: daysAgo(30),
  },
];
