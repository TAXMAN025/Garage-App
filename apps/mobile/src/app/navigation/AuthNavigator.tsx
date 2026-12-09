import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ProfileSetupScreen } from '../../features/auth/screens/ProfileSetupScreen';
import { RolePickerScreen } from '../../features/auth/screens/RolePickerScreen';
import { SplashScreen } from '../../features/auth/screens/SplashScreen';
import { buildScreens } from './buildScreens';
import { authScreens } from './registry';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

const screens = buildScreens(authScreens, {
  Splash: SplashScreen,
  RolePicker: RolePickerScreen,
  ProfileSetup: ProfileSetupScreen,
});
const headerless = new Set(['Splash', 'Onboarding']);

export function AuthNavigator() {
  return (
    <Stack.Navigator initialRouteName="Splash">
      {screens.map((s) => (
        <Stack.Screen
          key={s.name}
          name={s.name as keyof AuthStackParamList}
          component={s.component}
          options={{ title: s.title, headerShown: !headerless.has(s.name) }}
        />
      ))}
    </Stack.Navigator>
  );
}
