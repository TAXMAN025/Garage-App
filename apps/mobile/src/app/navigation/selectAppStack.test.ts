import { mockAccounts } from '../../features/auth/mockAccounts';
import { selectAppStack } from './selectAppStack';

describe('selectAppStack', () => {
  it('shows the auth stack when logged out', () => {
    expect(selectAppStack(null)).toBe('auth');
  });

  it('mounts the customer navigator for customers', () => {
    expect(selectAppStack(mockAccounts.customer)).toBe('customer');
  });

  it('mounts the mechanic navigator for approved mechanics', () => {
    expect(selectAppStack(mockAccounts.mechanicApproved)).toBe('mechanic');
  });

  it.each(['pending', 'submitted', 'rejected', 'suspended'] as const)(
    'keeps a mechanic with KYC %s in onboarding',
    (kycStatus) => {
      expect(selectAppStack({ ...mockAccounts.mechanicApproved, kycStatus })).toBe(
        'mechanicOnboarding',
      );
    },
  );
});
