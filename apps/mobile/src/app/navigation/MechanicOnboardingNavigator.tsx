import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../../features/auth/store';
import { makeProfileScreen } from '../../features/shared/profile/screens/ProfileScreen';
import { buildScreens } from './buildScreens';
import { mechanicOnboardingScreens } from './registry';
import type { MechanicOnboardingParamList } from './types';

const Stack = createNativeStackNavigator<MechanicOnboardingParamList>();

const screens = buildScreens(mechanicOnboardingScreens, {
  KycUnderReview: makeProfileScreen('KycUnderReview', mechanicOnboardingScreens.KycUnderReview),
});

/** KYC steps only. A mechanic who already submitted lands on the review screen. */
export function MechanicOnboardingNavigator() {
  const kycStatus = useAuthStore((s) =>
    s.session?.role === 'mechanic' ? s.session.kycStatus : 'pending',
  );
  return (
    <Stack.Navigator initialRouteName={kycStatus === 'pending' ? 'KycInfo' : 'KycUnderReview'}>
      {screens.map((s) => (
        <Stack.Screen
          key={s.name}
          name={s.name as keyof MechanicOnboardingParamList}
          component={s.component}
          options={{ title: s.title }}
        />
      ))}
    </Stack.Navigator>
  );
}
