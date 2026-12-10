import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Gift, House, ReceiptText, UserRound } from 'lucide-react-native';
import type { ComponentType } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { floatingTabBar } from './tabBar';
import { AddPhoneScreen } from '../../features/shared/profile/screens/AddPhoneScreen';
import { AddAddressScreen } from '../../features/customer/addresses/screens/AddAddressScreen';
import { AddressesScreen } from '../../features/customer/addresses/screens/AddressesScreen';
import { BookingConfirmScreen } from '../../features/customer/booking/screens/BookingConfirmScreen';
import { BookingEstimateScreen } from '../../features/customer/booking/screens/BookingEstimateScreen';
import { BookingIssueScreen } from '../../features/customer/booking/screens/BookingIssueScreen';
import { BookingLocationScreen } from '../../features/customer/booking/screens/BookingLocationScreen';
import { BookingServiceScreen } from '../../features/customer/booking/screens/BookingServiceScreen';
import { BookingVehicleScreen } from '../../features/customer/booking/screens/BookingVehicleScreen';
import { BookingsScreen } from '../../features/customer/history/screens/BookingsScreen';
import { JobDetailScreen } from '../../features/customer/history/screens/JobDetailScreen';
import { HomeScreen } from '../../features/customer/home/screens/HomeScreen';
import { OffersScreen } from '../../features/customer/offers/screens/OffersScreen';
import { PaymentMethodScreen } from '../../features/customer/payment/screens/PaymentMethodScreen';
import { PaymentSuccessScreen } from '../../features/customer/payment/screens/PaymentSuccessScreen';
import { CustomerProfileScreen } from '../../features/customer/profile/screens/CustomerProfileScreen';
import { QuoteApprovalScreen } from '../../features/customer/quote-approval/screens/QuoteApprovalScreen';
import { RateMechanicScreen } from '../../features/customer/rating/screens/RateMechanicScreen';
import { MechanicAssignedScreen } from '../../features/customer/tracking/screens/MechanicAssignedScreen';
import { SearchingScreen } from '../../features/customer/tracking/screens/SearchingScreen';
import { TrackingScreen } from '../../features/customer/tracking/screens/TrackingScreen';
import { AddVehicleScreen } from '../../features/customer/vehicles/screens/AddVehicleScreen';
import { VehiclesScreen } from '../../features/customer/vehicles/screens/VehiclesScreen';
import { HelpScreen } from '../../features/shared/help/screens/HelpScreen';
import { NotificationsScreen } from '../../features/shared/notifications/screens/NotificationsScreen';
import { EditProfileScreen } from '../../features/shared/settings/screens/EditProfileScreen';
import { SettingsScreen } from '../../features/shared/settings/screens/SettingsScreen';
import { JobRealtime } from '../../features/customer/jobs/JobRealtime';
import { buildScreens } from './buildScreens';
import { customerScreens, customerTabs } from './registry';
import type { CustomerStackParamList, CustomerTabParamList } from './types';

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const Stack = createNativeStackNavigator<CustomerStackParamList>();

const tabIcons = {
  CustomerHome: House,
  CustomerBookings: ReceiptText,
  CustomerOffers: Gift,
  CustomerProfile: UserRound,
};

const tabs = buildScreens(customerTabs, {
  CustomerHome: HomeScreen,
  CustomerBookings: BookingsScreen,
  CustomerOffers: OffersScreen,
  CustomerProfile: CustomerProfileScreen,
});

const real: Partial<Record<keyof CustomerStackParamList, ComponentType>> = {
  BookingService: BookingServiceScreen,
  BookingVehicle: BookingVehicleScreen,
  BookingIssue: BookingIssueScreen,
  BookingLocation: BookingLocationScreen,
  BookingEstimate: BookingEstimateScreen,
  BookingConfirm: BookingConfirmScreen,
  Searching: SearchingScreen,
  MechanicAssigned: MechanicAssignedScreen,
  Tracking: TrackingScreen,
  QuoteApproval: QuoteApprovalScreen,
  PaymentMethod: PaymentMethodScreen,
  PaymentSuccess: PaymentSuccessScreen,
  RateMechanic: RateMechanicScreen,
  JobDetail: JobDetailScreen,
  Vehicles: VehiclesScreen,
  AddVehicle: AddVehicleScreen,
  Addresses: AddressesScreen,
  AddAddress: AddAddressScreen,
  Notifications: NotificationsScreen,
  EditProfile: EditProfileScreen,
  AddPhone: AddPhoneScreen,
  Settings: SettingsScreen,
  Help: HelpScreen,
};
const screens = buildScreens(customerScreens, real as Record<string, ComponentType>);

/** Live-job screens where going "back" would leave the flow half way. */
const noBack = new Set(['Searching', 'MechanicAssigned', 'PaymentSuccess']);
/** Booking steps show the step header in the body instead. */
const bareHeader = new Set([
  'BookingService',
  'BookingVehicle',
  'BookingIssue',
  'BookingLocation',
  'BookingEstimate',
  'BookingConfirm',
]);

function CustomerTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator screenOptions={floatingTabBar(colors, insets)}>
      {tabs.map((s) => {
        const Icon = tabIcons[s.name as keyof typeof tabIcons];
        return (
          <Tab.Screen
            key={s.name}
            name={s.name as keyof CustomerTabParamList}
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

/** Customer app: tabs plus every flow screen on one stack (modals for quote and rating). */
export function CustomerNavigator() {
  return (
    <>
      <JobRealtime />
      <Stack.Navigator screenOptions={{ headerShadowVisible: false }}>
        <Stack.Screen
          name="CustomerTabs"
          component={CustomerTabs}
          options={{ headerShown: false }}
        />
        {screens.map((s) => (
          <Stack.Screen
            key={s.name}
            name={s.name as keyof CustomerStackParamList}
            component={s.component}
            options={{
              title: bareHeader.has(s.name) ? '' : s.title,
              presentation: s.presentation,
              headerBackVisible: !noBack.has(s.name),
              gestureEnabled: !noBack.has(s.name),
            }}
          />
        ))}
      </Stack.Navigator>
    </>
  );
}
