import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Wrench } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { Text } from '../../../components/ui';
import { useTheme } from '../../../theme';

const SPLASH_MS = 1200;

export function SplashScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const { colors } = useTheme();

  useEffect(() => {
    const t = setTimeout(() => navigation.replace('Onboarding'), SPLASH_MS);
    return () => clearTimeout(t);
  }, [navigation]);

  return (
    <View testID="screen-Splash" style={[styles.wrap, { backgroundColor: colors.primary }]}>
      <View style={[styles.logo, { backgroundColor: colors.textOnPrimary }]}>
        <Wrench size={44} color={colors.primary} />
      </View>
      <Text variant="display" color="onPrimary">
        Garage
      </Text>
      <Text color="onPrimary">Roadside help in minutes</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3] },
  logo: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
});
