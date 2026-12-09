import { Button } from '../../../../components/ui';
import { PlaceholderScreen } from '../../../../components/PlaceholderScreen';
import { DevRoleSwitch } from '../../../auth/components/DevRoleSwitch';
import { useAuthStore } from '../../../auth/store';

/** Shared by both roles. */
export function ProfileScreen() {
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);

  return (
    <PlaceholderScreen
      testID="screen-profile"
      title={session?.name ?? 'Profile'}
      subtitle={`Role: ${session?.role ?? '-'}`}
    >
      <Button testID="profile-logout" label="Log out" variant="secondary" onPress={signOut} />
      <DevRoleSwitch />
    </PlaceholderScreen>
  );
}
