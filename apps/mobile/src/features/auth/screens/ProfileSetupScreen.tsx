import { UserRole } from '@garage/shared-types';
import { makeStubScreen } from '../../../app/navigation/StubScreen';
import { authScreens } from '../../../app/navigation/registry';
import { Button } from '../../../components/ui';
import { mockAccounts } from '../mockAccounts';
import { useAuthStore } from '../store';

function FinishButton() {
  const pendingRole = useAuthStore((s) => s.pendingRole);
  const signIn = useAuthStore((s) => s.signIn);
  return (
    <Button
      testID="profile-setup-finish"
      label="Finish"
      onPress={() =>
        // Mock signup: a new customer, or a new mechanic who still needs KYC.
        signIn(
          pendingRole === UserRole.Mechanic ? mockAccounts.mechanicPending : mockAccounts.customer,
        )
      }
    />
  );
}

export const ProfileSetupScreen = makeStubScreen('ProfileSetup', authScreens.ProfileSetup, () => (
  <FinishButton />
));
