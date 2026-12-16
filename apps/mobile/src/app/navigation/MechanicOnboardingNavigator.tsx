import { useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../../features/auth/store';
import { useSubscription } from '../../features/mechanic/subscription/api';
import {
  SubscriptionScreen,
  SubscriptionSuccessScreen,
} from '../../features/mechanic/subscription/screens/SubscriptionScreens';
import { QueryState, Screen } from '../../components/ui';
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
  Subscription: SubscriptionScreen,
  SubscriptionSuccess: SubscriptionSuccessScreen,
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
 * Plan, then KYC. `pending` (not submitted yet) starts at the ₹799 plan until it is paid, then at
 * KYC step 1; anything else → review screen. Submitting resets this stack to the review screen
 * (KycBankScreen).
 */
export function MechanicOnboardingNavigator() {
  const kycStatus = useAuthStore((s) =>
    s.session?.role === 'mechanic' ? s.session.kycStatus : 'pending',
  );
  if (kycStatus !== 'pending') return <OnboardingStack start="KycUnderReview" />;
  return <PendingStart />;
}

/** Not submitted yet: wait for the plan's status once, then pick the first screen. */
function PendingStart() {
  const query = useSubscription();
  // Decided on the first answer only: buying later moves on by navigation, not by remounting.
  const [start, setStart] = useState<keyof MechanicOnboardingParamList | null>(null);
  if (!start && query.data) {
    const paid = query.data.status === 'paid_awaiting_kyc' || query.data.status === 'active';
    setStart(paid ? 'KycInfo' : 'Subscription'); // state from the first answer (render-time update)
  }
  if (start) return <OnboardingStack start={start} />;
  return (
    <Screen testID="screen-OnboardingLoading" safeTop>
      <QueryState query={query} skeletonRows={3} testID="onboarding-start">
        {() => null}
      </QueryState>
    </Screen>
  );
}

function OnboardingStack({ start }: { start: keyof MechanicOnboardingParamList }) {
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
            title:
              (s.name.startsWith('Kyc') && s.name !== 'KycUnderReview') ||
              s.name.startsWith('Subscription')
                ? ''
                : s.title,
            headerBackVisible: s.name !== 'KycUnderReview' && s.name !== 'SubscriptionSuccess',
            gestureEnabled: s.name !== 'SubscriptionSuccess',
          }}
        />
      ))}
    </Stack.Navigator>
  );
}
