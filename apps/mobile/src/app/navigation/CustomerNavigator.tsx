import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Gift, House, ReceiptText, UserRound } from 'lucide-react-native';
import { makeProfileScreen } from '../../features/shared/profile/screens/ProfileScreen';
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
  CustomerProfile: makeProfileScreen('CustomerProfile', {
    ...customerTabs.CustomerProfile,
    links: [
      { label: 'Edit profile', to: 'EditProfile' },
      { label: 'My vehicles', to: 'Vehicles' },
      { label: 'Saved addresses', to: 'Addresses' },
      { label: 'Settings', to: 'Settings' },
      { label: 'Help & support', to: 'Help' },
    ],
  }),
});
const screens = buildScreens(customerScreens);

function CustomerTabs() {
  return (
    <Tab.Navigator>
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
    <Stack.Navigator>
      <Stack.Screen name="CustomerTabs" component={CustomerTabs} options={{ headerShown: false }} />
      {screens.map((s) => (
        <Stack.Screen
          key={s.name}
          name={s.name as keyof CustomerStackParamList}
          component={s.component}
          options={{ title: s.title, presentation: s.presentation }}
        />
      ))}
    </Stack.Navigator>
  );
}
