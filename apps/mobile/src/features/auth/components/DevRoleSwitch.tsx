import { space } from '@garage/ui-tokens';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from '../../../components/ui';
import { mockAccounts, type MockAccountKey } from '../mockAccounts';
import { useAuthStore } from '../store';

const options: { key: MockAccountKey; label: string }[] = [
  { key: 'customer', label: 'Customer' },
  { key: 'mechanicApproved', label: 'Mechanic (approved)' },
  { key: 'mechanicPending', label: 'Mechanic (KYC pending)' },
];

/** Dev-only: sign in as one of the mock roles. Lives in the DevMenu sheet. */
export function DevRoleSwitch({ onDone }: { onDone?: () => void }) {
  const session = useAuthStore((s) => s.session);
  const signIn = useAuthStore((s) => s.signIn);
  const signOut = useAuthStore((s) => s.signOut);

  if (!__DEV__) return null;

  return (
    <View style={styles.panel} testID="dev-role-switch">
      <Text variant="overline" color="secondary">
        Sign in as
      </Text>
      <View style={styles.row}>
        {options.map(({ key, label }) => (
          <Button
            key={key}
            testID={`dev-login-${key}`}
            label={label}
            block={false}
            variant={session?.userId === mockAccounts[key].userId ? 'primary' : 'secondary'}
            onPress={() => {
              signIn(mockAccounts[key]);
              onDone?.();
            }}
          />
        ))}
        {session ? (
          <Button
            testID="dev-logout"
            label="Log out"
            block={false}
            variant="danger"
            onPress={() => {
              signOut();
              onDone?.();
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: space[2] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
