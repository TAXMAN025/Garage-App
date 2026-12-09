import { UserRole } from '@garage/shared-types';
import { Button } from '../../../../components/ui';
import { PlaceholderScreen } from '../../../../components/PlaceholderScreen';
import { DevRoleSwitch } from '../../../auth/components/DevRoleSwitch';
import { useAuthStore } from '../../../auth/store';

/** Mechanics whose KYC isn't approved see only this stack. KYC steps arrive in UI.3. */
export function KycStatusScreen() {
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const kyc = session?.role === UserRole.Mechanic ? session.kycStatus : '-';

  return (
    <PlaceholderScreen
      testID="screen-mechanic-onboarding"
      title="Your KYC is under review"
      subtitle={`Status: ${kyc}. You'll get jobs once an admin approves your documents.`}
    >
      <Button testID="onboarding-logout" label="Log out" variant="secondary" onPress={signOut} />
      <DevRoleSwitch />
    </PlaceholderScreen>
  );
}
