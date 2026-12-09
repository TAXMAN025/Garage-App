import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet, Button, Text } from '../../components/ui';
import { shadow, useTheme } from '../../theme';
import { DevRoleSwitch } from '../auth/components/DevRoleSwitch';
import { useAuthStore } from '../auth/store';
import { JobStatusJumper } from './JobStatusJumper';

/**
 * Floating DEV button on every screen (debug builds only): switch mock role,
 * open the UI Kit, or jump to any screen.
 */
export function DevMenu() {
  const [open, setOpen] = useState(false);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const session = useAuthStore((s) => s.session);
  const signIn = useAuthStore((s) => s.signIn);

  if (!__DEV__) return null;

  const go = (to: 'UiKit' | 'ScreenDirectory') => {
    setOpen(false);
    navigation.navigate(to);
  };
  const isMechanic = session?.role === 'mechanic';
  const approved = isMechanic && session.kycStatus === 'approved';

  return (
    <>
      <Pressable
        testID="dev-menu-fab"
        accessibilityRole="button"
        accessibilityLabel="Developer menu"
        onPress={() => setOpen(true)}
        style={[
          styles.fab,
          { top: insets.top + 220, backgroundColor: colors.warning },
          shadow('card', colors.shadow),
        ]}
      >
        <Text variant="overline" color="onPrimary">
          Dev
        </Text>
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Developer menu">
        <DevRoleSwitch onDone={() => setOpen(false)} />
        <JobStatusJumper />
        {isMechanic && !approved ? (
          <Button
            testID="dev-approve-kyc"
            label="Approve my KYC"
            variant="secondary"
            onPress={() => {
              setOpen(false);
              signIn({ ...session, kycStatus: 'approved' });
            }}
          />
        ) : null}
        {approved ? (
          <Button
            testID="dev-simulate-offer"
            label="Simulate incoming offer"
            variant="secondary"
            onPress={() => {
              setOpen(false);
              navigation.navigate('Mechanic', { screen: 'IncomingOffer' });
            }}
          />
        ) : null}
        <Button
          testID="dev-open-directory"
          label="All screens"
          variant="secondary"
          onPress={() => go('ScreenDirectory')}
        />
        <Button
          testID="dev-open-ui-kit"
          label="UI Kit"
          variant="ghost"
          onPress={() => go('UiKit')}
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  // Small tab on the right edge: clear of headers, footers and tab bars.
  fab: {
    position: 'absolute',
    right: 0,
    height: 32,
    paddingHorizontal: space[2],
    borderTopLeftRadius: radius.full,
    borderBottomLeftRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
