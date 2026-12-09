import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { makeStubScreen } from '../../../app/navigation/StubScreen';
import { authScreens } from '../../../app/navigation/registry';

const Stub = makeStubScreen('Splash', authScreens.Splash);
const SPLASH_MS = 1200;

export function SplashScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  useEffect(() => {
    const t = setTimeout(() => navigation.replace('Onboarding'), SPLASH_MS);
    return () => clearTimeout(t);
  }, [navigation]);
  return <Stub />;
}
