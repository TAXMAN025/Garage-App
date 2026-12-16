import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BriefcaseBusiness, House, UserRound, Wallet } from 'lucide-react-native';
import type { ComponentType } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { floatingTabBar } from './tabBar';
import { JobDetailScreen } from '../../features/customer/history/screens/JobDetailScreen';
import {
  JobArrivedScreen,
  JobAwaitingApprovalScreen,
  JobBuildQuoteScreen,
  JobCollectPaymentScreen,
  JobCompleteScreen,
  JobDiagnosisScreen,
  JobInProgressScreen,
  JobNavigateScreen,
} from '../../features/mechanic/active-job/screens/ActiveJobScreens';
import { DispatchController } from '../../features/mechanic/dispatch/DispatchController';
import { GoOnlineScreen } from '../../features/mechanic/dispatch/screens/GoOnlineScreen';
import { EarningsScreen } from '../../features/mechanic/earnings/screens/EarningsScreen';
import { PayoutsScreen } from '../../features/mechanic/earnings/screens/PayoutsScreen';
import { MechanicJobsScreen } from '../../features/mechanic/history/screens/MechanicJobsScreen';
import { MechanicHomeScreen } from '../../features/mechanic/home/screens/MechanicHomeScreen';
import { IncomingOfferScreen } from '../../features/mechanic/job-requests/screens/IncomingOfferScreen';
import { DocumentStatusScreen } from '../../features/mechanic/profile/screens/DocumentStatusScreen';
import { MechanicProfileScreen } from '../../features/mechanic/profile/screens/MechanicProfileScreen';
import { RatingsScreen } from '../../features/mechanic/ratings/screens/RatingsScreen';
import {
  SubscriptionScreen,
  SubscriptionSuccessScreen,
} from '../../features/mechanic/subscription/screens/SubscriptionScreens';
import { HelpScreen } from '../../features/shared/help/screens/HelpScreen';
import { NotificationsScreen } from '../../features/shared/notifications/screens/NotificationsScreen';
import { EditProfileScreen } from '../../features/shared/settings/screens/EditProfileScreen';
import { SettingsScreen } from '../../features/shared/settings/screens/SettingsScreen';
import { buildScreens } from './buildScreens';
import { mechanicScreens, mechanicTabs } from './registry';
import type { MechanicStackParamList, MechanicTabParamList } from './types';

const Tab = createBottomTabNavigator<MechanicTabParamList>();
const Stack = createNativeStackNavigator<MechanicStackParamList>();

const tabIcons = {
  MechanicHome: House,
  MechanicJobs: BriefcaseBusiness,
  MechanicEarnings: Wallet,
  MechanicProfile: UserRound,
};

const tabs = buildScreens(mechanicTabs, {
  MechanicHome: MechanicHomeScreen,
  MechanicJobs: MechanicJobsScreen,
  MechanicEarnings: EarningsScreen,
  MechanicProfile: MechanicProfileScreen,
});

const real: Partial<Record<keyof MechanicStackParamList, ComponentType>> = {
  IncomingOffer: IncomingOfferScreen,
  GoOnline: GoOnlineScreen,
  JobNavigate: JobNavigateScreen,
  JobArrived: JobArrivedScreen,
  JobDiagnosis: JobDiagnosisScreen,
  JobBuildQuote: JobBuildQuoteScreen,
  JobAwaitingApproval: JobAwaitingApprovalScreen,
  JobInProgress: JobInProgressScreen,
  JobComplete: JobCompleteScreen,
  JobCollectPayment: JobCollectPaymentScreen,
  // Same timeline view as the customer's; route params are identical ({ jobId }).
  MechanicJobDetail: JobDetailScreen,
  Subscription: SubscriptionScreen,
  SubscriptionSuccess: SubscriptionSuccessScreen,
  Payouts: PayoutsScreen,
  Ratings: RatingsScreen,
  DocumentStatus: DocumentStatusScreen,
  Notifications: NotificationsScreen,
  EditProfile: EditProfileScreen,
  Settings: SettingsScreen,
  Help: HelpScreen,
};
const screens = buildScreens(mechanicScreens, real as Record<string, ComponentType>);

/** Active-job screens advance by status; no swiping back out of them. */
const noBack = new Set([
  'JobNavigate',
  'JobArrived',
  'JobAwaitingApproval',
  'JobInProgress',
  'JobComplete',
  'JobCollectPayment',
  'SubscriptionSuccess',
]);

function MechanicTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator screenOptions={floatingTabBar(colors, insets)}>
      {tabs.map((s) => {
        const Icon = tabIcons[s.name as keyof typeof tabIcons];
        return (
          <Tab.Screen
            key={s.name}
            name={s.name as keyof MechanicTabParamList}
            component={s.component}
            options={{
              title: s.title,
              tabBarIcon: ({ color, size }) => <Icon color={color} size={size} />,
            }}
          />
        );
      })}
    </Tab.Navigator>
  );
}

/** Only mounted for mechanics with approved KYC (see selectAppStack). */
export function MechanicNavigator() {
  return (
    <>
      <DispatchController />
      <Stack.Navigator screenOptions={{ headerShadowVisible: false }}>
        <Stack.Screen
          name="MechanicTabs"
          component={MechanicTabs}
          options={{ headerShown: false }}
        />
        {screens.map((s) => (
          <Stack.Screen
            key={s.name}
            name={s.name as keyof MechanicStackParamList}
            component={s.component}
            options={{
              title: s.title,
              presentation: s.presentation,
              headerShown: s.presentation !== 'fullScreenModal',
              headerBackVisible: !noBack.has(s.name),
              gestureEnabled: !noBack.has(s.name),
            }}
          />
        ))}
      </Stack.Navigator>
    </>
  );
}
