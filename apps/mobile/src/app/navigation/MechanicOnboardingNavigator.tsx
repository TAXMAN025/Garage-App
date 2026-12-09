import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { KycStatusScreen } from '../../features/mechanic/onboarding-kyc/screens/KycStatusScreen';
import type { MechanicOnboardingParamList } from './types';

const Stack = createNativeStackNavigator<MechanicOnboardingParamList>();

export function MechanicOnboardingNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="KycStatus"
        component={KycStatusScreen}
        options={{ title: 'Onboarding' }}
      />
    </Stack.Navigator>
  );
}
