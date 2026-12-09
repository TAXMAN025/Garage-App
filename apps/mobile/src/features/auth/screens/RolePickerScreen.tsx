import { UserRole } from '@garage/shared-types';
import { ChoiceButton } from '../../../components/ChoiceButton';
import { PlaceholderScreen } from '../../../components/PlaceholderScreen';
import { mockAccounts } from '../mockAccounts';
import { useAuthStore } from '../store';

/**
 * Signup role picker: sets users.role. Until OTP signup exists (P0.5), picking a role
 * signs in a mock account of that role; a new mechanic starts with KYC pending.
 */
export function RolePickerScreen() {
  const setPendingRole = useAuthStore((s) => s.setPendingRole);
  const signIn = useAuthStore((s) => s.signIn);

  const pick = (role: UserRole) => {
    setPendingRole(role);
    signIn(role === UserRole.Customer ? mockAccounts.customer : mockAccounts.mechanicPending);
  };

  return (
    <PlaceholderScreen testID="screen-role-picker" title="How will you use Garage?">
      <ChoiceButton
        testID="role-customer"
        label="I need help"
        description="Book a mechanic for a puncture, battery, towing, fuel or breakdown"
        onPress={() => pick(UserRole.Customer)}
      />
      <ChoiceButton
        testID="role-mechanic"
        label="I'm a mechanic"
        description="Get nearby jobs once your KYC is approved"
        onPress={() => pick(UserRole.Mechanic)}
      />
    </PlaceholderScreen>
  );
}
