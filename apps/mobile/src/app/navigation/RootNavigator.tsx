import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../../features/auth/store';
import { ScreenDirectoryScreen } from '../../features/dev/screen-directory/ScreenDirectoryScreen';
import { UiKitScreen } from '../../features/dev/ui-kit/screens/UiKitScreen';
import { AuthNavigator } from './AuthNavigator';
import { CustomerNavigator } from './CustomerNavigator';
import { MechanicNavigator } from './MechanicNavigator';
import { MechanicOnboardingNavigator } from './MechanicOnboardingNavigator';
import { selectAppStack } from './selectAppStack';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * One app, role-based: logged out -> auth stack; customer -> CustomerNavigator;
 * mechanic -> MechanicNavigator, or onboarding only until KYC is approved.
 * Only one branch is ever registered, so a role can't navigate into another role's screens.
 */
export function RootNavigator() {
  const stack = useAuthStore((s) => selectAppStack(s.session));

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {stack === 'auth' && <Stack.Screen name="Auth" component={AuthNavigator} />}
      {stack === 'customer' && <Stack.Screen name="Customer" component={CustomerNavigator} />}
      {stack === 'mechanic' && <Stack.Screen name="Mechanic" component={MechanicNavigator} />}
      {stack === 'mechanicOnboarding' && (
        <Stack.Screen name="MechanicOnboarding" component={MechanicOnboardingNavigator} />
      )}
      {__DEV__ && (
        <Stack.Group screenOptions={{ headerShown: true, presentation: 'modal' }}>
          <Stack.Screen name="UiKit" component={UiKitScreen} options={{ title: 'UI Kit' }} />
          <Stack.Screen
            name="ScreenDirectory"
            component={ScreenDirectoryScreen}
            options={{ title: 'All screens' }}
          />
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
}
