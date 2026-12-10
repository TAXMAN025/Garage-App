import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Wrench } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { Button, Text } from '../../../components/ui';
import { useTheme } from '../../../theme';
import { restoreSession } from '../session';
import { useAuthStore } from '../store';

const SPLASH_MS = 1200;

export function SplashScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const { colors } = useTheme();

  const signIn = useAuthStore((s) => s.signIn);
  const [attempt, setAttempt] = useState(0);
  const [offline, setOffline] = useState(false);

  // Restore a stored session (refresh token in Keychain) while the logo shows; otherwise onboarding.
  // If the API can't be reached, keep the login and offer a retry instead of signing out.
  useEffect(() => {
    let cancelled = false;
    const minimum = new Promise<void>((resolve) => setTimeout(() => resolve(), SPLASH_MS));
    void Promise.all([restoreSession(), minimum]).then(([result]) => {
      if (cancelled) return;
      if (result.kind === 'session') signIn(result.session);
      else if (result.kind === 'offline') setOffline(true);
      else navigation.replace('Onboarding');
    });
    return () => {
      cancelled = true;
    };
  }, [navigation, signIn, attempt]);

  return (
    <View testID="screen-Splash" style={[styles.wrap, { backgroundColor: colors.primary }]}>
      <View style={[styles.logo, { backgroundColor: colors.textOnPrimary }]}>
        <Wrench size={44} color={colors.primary} />
      </View>
      <Text variant="display" color="onPrimary">
        Garage
      </Text>
      <Text color="onPrimary">Roadside help in minutes</Text>
      {offline ? (
        <View style={styles.offline} testID="splash-offline">
          <Text color="onPrimary" align="center">
            Can't reach Garage right now. Check your internet connection and try again.
          </Text>
          <Button
            testID="splash-retry"
            label="Try again"
            variant="secondary"
            block={false}
            style={styles.retry}
            onPress={() => {
              setOffline(false);
              setAttempt((n) => n + 1);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3] },
  offline: {
    alignItems: 'center',
    gap: space[4],
    marginTop: space[6],
    paddingHorizontal: space[6],
  },
  retry: { alignSelf: 'center' },
  logo: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
});
