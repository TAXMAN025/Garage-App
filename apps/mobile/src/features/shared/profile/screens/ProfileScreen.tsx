import { LogOut } from 'lucide-react-native';
import { makeStubScreen, type StubSpec } from '../../../../app/navigation/StubScreen';
import { Button } from '../../../../components/ui';
import { useAuthStore } from '../../../auth/store';

function SignOutButton({ testID }: { testID: string }) {
  const signOut = useAuthStore((s) => s.signOut);
  return (
    <Button testID={testID} label="Log out" icon={LogOut} variant="dangerSoft" onPress={signOut} />
  );
}

/** Profile tab / KYC review: a stub plus a working log out. */
export function makeProfileScreen(name: string, spec: StubSpec) {
  return makeStubScreen(name, spec, () => <SignOutButton testID={`logout-${name}`} />);
}
