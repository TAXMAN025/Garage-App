import { KycStatus, UserRole } from '@garage/shared-types';
import type { Session } from './store';

/**
 * Mock sessions for the dev role switch, until real OTP auth lands in P0.5.
 * Only used when __DEV__ is true.
 */
export const mockAccounts = {
  customer: {
    userId: 'mock-customer-1',
    name: 'Riya Patel',
    role: UserRole.Customer,
  },
  mechanicApproved: {
    userId: 'mock-mechanic-1',
    name: 'Imran Shaikh',
    role: UserRole.Mechanic,
    kycStatus: KycStatus.Approved,
  },
  mechanicPending: {
    userId: 'mock-mechanic-2',
    name: 'Kiran Desai',
    role: UserRole.Mechanic,
    kycStatus: KycStatus.Submitted,
  },
} as const satisfies Record<string, Session>;

export type MockAccountKey = keyof typeof mockAccounts;
