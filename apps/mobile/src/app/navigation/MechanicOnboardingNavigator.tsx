import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../../features/auth/store';
import {
  KycBankScreen,
  KycDocumentsScreen,
  KycEquipmentScreen,
  KycInfoScreen,
  KycSkillsScreen,
  KycVehicleTypesScreen,
} from '../../features/mechanic/onboarding-kyc/screens/KycScreens';
import { AddPhoneScreen } from '../../features/shared/profile/screens/AddPhoneScreen';
import { KycUnderReviewScreen } from '../../features/mechanic/onboarding-kyc/screens/KycUnderReviewScreen';
import { buildScreens } from './buildScreens';
import { mechanicOnboardingScreens } from './registry';
import type { MechanicOnboardingParamList } from './types';

const Stack = createNativeStackNavigator<MechanicOnboardingParamList>();

const screens = buildScreens(mechanicOnboardingScreens, {
  KycInfo: KycInfoScreen,
  KycSkills: KycSkillsScreen,
  KycVehicleTypes: KycVehicleTypesScreen,
  KycEquipment: KycEquipmentScreen,
  KycDocuments: KycDocumentsScreen,
  KycBank: KycBankScreen,
  KycUnderReview: KycUnderReviewScreen,
  AddPhone: AddPhoneScreen,
});

/**
 * KYC steps only. `pending` = not submitted yet → step 1; anything else → review screen.
 * Submitting resets this stack to the review screen (KycBankScreen).
 */
export function MechanicOnboardingNavigator() {
  const kycStatus = useAuthStore((s) =>
    s.session?.role === 'mechanic' ? s.session.kycStatus : 'pending',
  );
  const start = kycStatus === 'pending' ? 'KycInfo' : 'KycUnderReview';
  return (
    <Stack.Navigator
      key={start}
      initialRouteName={start}
      screenOptions={{ headerShadowVisible: false }}
    >
      {screens.map((s) => (
        <Stack.Screen
          key={s.name}
          name={s.name as keyof MechanicOnboardingParamList}
          component={s.component}
          options={{
            title: s.name.startsWith('Kyc') && s.name !== 'KycUnderReview' ? '' : s.title,
            headerBackVisible: s.name !== 'KycUnderReview',
          }}
        />
      ))}
    </Stack.Navigator>
  );
}
