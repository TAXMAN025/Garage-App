import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LoginScreen } from '../../features/auth/screens/LoginScreen';
import { OnboardingScreen } from '../../features/auth/screens/OnboardingScreen';
import { OtpScreen } from '../../features/auth/screens/OtpScreen';
import { ProfileSetupScreen } from '../../features/auth/screens/ProfileSetupScreen';
import { RolePickerScreen } from '../../features/auth/screens/RolePickerScreen';
import { SplashScreen } from '../../features/auth/screens/SplashScreen';
import { buildScreens } from './buildScreens';
import { authScreens } from './registry';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

const screens = buildScreens(authScreens, {
  Splash: SplashScreen,
  Onboarding: OnboardingScreen,
  Login: LoginScreen,
  Otp: OtpScreen,
  RolePicker: RolePickerScreen,
  ProfileSetup: ProfileSetupScreen,
});
const headerless = new Set(['Splash', 'Onboarding', 'Login']);

export function AuthNavigator() {
  return (
    <Stack.Navigator initialRouteName="Splash">
      {screens.map((s) => (
        <Stack.Screen
          key={s.name}
          name={s.name as keyof AuthStackParamList}
          component={s.component}
          options={{
            title: headerless.has(s.name) ? s.title : '',
            headerShown: !headerless.has(s.name),
            headerShadowVisible: false,
          }}
        />
      ))}
    </Stack.Navigator>
  );
}
