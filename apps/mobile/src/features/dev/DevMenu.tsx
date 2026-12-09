import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet, Button, Text } from '../../components/ui';
import { shadow, useTheme } from '../../theme';
import { DevRoleSwitch } from '../auth/components/DevRoleSwitch';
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

  if (!__DEV__) return null;

  const go = (to: 'UiKit' | 'ScreenDirectory') => {
    setOpen(false);
    navigation.navigate(to);
  };

  return (
    <>
      <Pressable
        testID="dev-menu-fab"
        accessibilityRole="button"
        accessibilityLabel="Developer menu"
        onPress={() => setOpen(true)}
        style={[
          styles.fab,
          { bottom: insets.bottom + 88, backgroundColor: colors.warning },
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
  fab: {
    position: 'absolute',
    left: space[3],
    height: 36,
    paddingHorizontal: space[3],
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
