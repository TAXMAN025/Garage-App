import { KycStatus, UserRole } from '@garage/shared-types';
import type { Session } from '../../features/auth/store';

export type AppStack = 'auth' | 'customer' | 'mechanic' | 'mechanicOnboarding';

/**
 * Which navigator the signed-in user gets. Mechanics see only onboarding until KYC is
 * approved. The API enforces the same split with role guards; this is not the only gate.
 */
export function selectAppStack(session: Session | null): AppStack {
  if (!session) return 'auth';
  if (session.role === UserRole.Customer) return 'customer';
  return session.kycStatus === KycStatus.Approved ? 'mechanic' : 'mechanicOnboarding';
}
