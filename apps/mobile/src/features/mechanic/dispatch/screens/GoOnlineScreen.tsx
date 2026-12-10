import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import {
  BellRing,
  Check,
  type LucideIcon,
  MapPin,
  Maximize2,
  Navigation,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Button, Card, Screen, Text } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import {
  checkAll,
  type PermissionKey,
  type PermissionState,
  REQUIRED,
  requestPermission,
} from '../permissions';
import { useOnlineToggle } from '../useOnlineToggle';

interface Step {
  key: PermissionKey;
  icon: LucideIcon;
  title: string;
  why: string;
  action: string;
}

const STEPS: Step[] = [
  {
    key: 'location',
    icon: MapPin,
    title: 'Precise location',
    why: 'Jobs go to the nearest mechanic. We read your location only while you are online, and stop the moment you go offline.',
    action: 'Allow location',
  },
  {
    key: 'notifications',
    icon: BellRing,
    title: 'Notifications',
    why: 'A new job rings like a call, and you have 45 seconds to accept. Without notifications you will miss jobs while the app is in the background.',
    action: 'Allow notifications',
  },
  {
    key: 'background',
    icon: Navigation,
    title: 'Location in the background (recommended)',
    why: 'Choose “Allow all the time” so jobs keep finding you when you switch to Maps or WhatsApp. You will always see a notification while location is shared.',
    action: 'Open settings',
  },
  {
    key: 'fullScreen',
    icon: Maximize2,
    title: 'Full-screen job requests (recommended)',
    why: 'Shows the job request over the lock screen, so you can accept without unlocking first.',
    action: 'Open settings',
  },
];

/** Explains each permission before asking, then goes online once the required ones are granted. */
export function GoOnlineScreen() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const { goOnline, busy } = useOnlineToggle();
  const [states, setStates] = useState<Record<PermissionKey, PermissionState> | null>(null);

  const refresh = useCallback(() => void checkAll().then(setStates), []);
  useEffect(() => {
    refresh();
    // Some steps happen in Settings: re-check when the user comes back.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const ready = states !== null && REQUIRED.every((k) => states[k] === 'granted');

  return (
    <Screen
      testID="screen-GoOnline"
      footer={
        <Button
          testID="go-online"
          label="Go online"
          disabled={!ready}
          loading={busy}
          onPress={async () => {
            if (await goOnline({ skipPermissionCheck: true })) navigation.goBack();
          }}
        />
      }
    >
      <Text color="secondary">
        A few permissions so job requests reach you. Location and notifications are needed to go
        online.
      </Text>
      {STEPS.map((step) => {
        const state = states?.[step.key];
        const granted = state === 'granted';
        const Icon = step.icon;
        return (
          <Card key={step.key} style={styles.card} testID={`perm-${step.key}`}>
            <View style={styles.row}>
              <Icon size={22} color={granted ? colors.success : colors.primary} />
              <Text variant="h3" style={styles.flex}>
                {step.title}
              </Text>
              {granted ? (
                <Check size={22} color={colors.success} accessibilityLabel="Allowed" />
              ) : null}
            </View>
            <Text color="secondary">{step.why}</Text>
            {!granted && state !== undefined ? (
              <>
                {state === 'blocked' ? (
                  <Text variant="caption" color="warning">
                    Turned off for this app. Allow it in Settings.
                  </Text>
                ) : null}
                <Button
                  testID={`perm-${step.key}-allow`}
                  label={step.action}
                  variant="secondary"
                  onPress={async () => {
                    await requestPermission(step.key);
                    refresh();
                  }}
                />
              </>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
});
