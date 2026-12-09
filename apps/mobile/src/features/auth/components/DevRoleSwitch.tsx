import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { ChoiceButton } from '../../../components/ChoiceButton';
import { Button, Text } from '../../../components/ui';
import { useTheme } from '../../../theme';
import { mockAccounts, type MockAccountKey } from '../mockAccounts';
import { useAuthStore } from '../store';

const options: { key: MockAccountKey; label: string }[] = [
  { key: 'customer', label: 'Customer' },
  { key: 'mechanicApproved', label: 'Mechanic (approved)' },
  { key: 'mechanicPending', label: 'Mechanic (KYC pending)' },
];

/** Dev-only panel to jump between mock roles. Renders nothing in release builds. */
export function DevRoleSwitch() {
  const session = useAuthStore((s) => s.session);
  const signIn = useAuthStore((s) => s.signIn);
  const signOut = useAuthStore((s) => s.signOut);
  const navigation = useNavigation();
  const { colors, scheme } = useTheme();
  const panelBg = scheme === 'dark' ? colors.bgScreen : colors.warningBg;

  if (!__DEV__) return null;

  return (
    <View
      style={[styles.panel, { borderColor: colors.warning, backgroundColor: panelBg }]}
      testID="dev-role-switch"
    >
      <Text variant="overline" color={scheme === 'dark' ? 'warning' : 'primary'}>
        DEV · sign in as
      </Text>
      {options.map(({ key, label }) => (
        <ChoiceButton
          key={key}
          testID={`dev-login-${key}`}
          label={label}
          description={session?.userId === mockAccounts[key].userId ? 'Current' : undefined}
          onPress={() => signIn(mockAccounts[key])}
        />
      ))}
      {session ? (
        <Button testID="dev-logout" label="Log out" variant="secondary" onPress={signOut} />
      ) : null}
      <Button
        testID="dev-open-ui-kit"
        label="Open UI Kit"
        variant="ghost"
        onPress={() => navigation.navigate('UiKit')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: space[2],
    padding: space[4],
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});
