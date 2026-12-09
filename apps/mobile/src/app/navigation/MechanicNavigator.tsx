import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BriefcaseBusiness, House, UserRound, Wallet } from 'lucide-react-native';
import { HelpScreen } from '../../features/shared/help/screens/HelpScreen';
import { NotificationsScreen } from '../../features/shared/notifications/screens/NotificationsScreen';
import { makeProfileScreen } from '../../features/shared/profile/screens/ProfileScreen';
import { EditProfileScreen } from '../../features/shared/settings/screens/EditProfileScreen';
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
  MechanicProfile: makeProfileScreen('MechanicProfile', {
    ...mechanicTabs.MechanicProfile,
    links: [
      { label: 'Edit profile', to: 'EditProfile' },
      { label: 'Ratings', to: 'Ratings' },
      { label: 'Documents', to: 'DocumentStatus' },
      { label: 'Payouts', to: 'Payouts' },
      { label: 'Help & support', to: 'Help' },
    ],
  }),
});
const screens = buildScreens(mechanicScreens, {
  Notifications: NotificationsScreen,
  Help: HelpScreen,
  EditProfile: EditProfileScreen,
});

function MechanicTabs() {
  return (
    <Tab.Navigator>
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
    <Stack.Navigator>
      <Stack.Screen name="MechanicTabs" component={MechanicTabs} options={{ headerShown: false }} />
      {screens.map((s) => (
        <Stack.Screen
          key={s.name}
          name={s.name as keyof MechanicStackParamList}
          component={s.component}
          options={{
            title: s.title,
            presentation: s.presentation,
            headerShown: s.presentation !== 'fullScreenModal',
          }}
        />
      ))}
    </Stack.Navigator>
  );
}
