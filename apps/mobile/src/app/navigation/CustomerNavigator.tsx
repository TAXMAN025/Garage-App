import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  CustomerBookingsScreen,
  CustomerHomeScreen,
} from '../../features/customer/home/screens/CustomerHomeScreen';
import { ProfileScreen } from '../../features/shared/profile/screens/ProfileScreen';
import type { CustomerTabParamList } from './types';

const Tab = createBottomTabNavigator<CustomerTabParamList>();

export function CustomerNavigator() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="CustomerHome" component={CustomerHomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen
        name="CustomerBookings"
        component={CustomerBookingsScreen}
        options={{ title: 'Bookings' }}
      />
      <Tab.Screen name="CustomerProfile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}
