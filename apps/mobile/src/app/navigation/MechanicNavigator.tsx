import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MechanicEarningsScreen } from '../../features/mechanic/earnings/screens/MechanicEarningsScreen';
import { MechanicHomeScreen } from '../../features/mechanic/home/screens/MechanicHomeScreen';
import { MechanicJobsScreen } from '../../features/mechanic/job-requests/screens/MechanicJobsScreen';
import { ProfileScreen } from '../../features/shared/profile/screens/ProfileScreen';
import type { MechanicTabParamList } from './types';

const Tab = createBottomTabNavigator<MechanicTabParamList>();

/** Only mounted for mechanics with approved KYC (see selectAppStack). */
export function MechanicNavigator() {
  return (
    <Tab.Navigator>
      <Tab.Screen name="MechanicHome" component={MechanicHomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="MechanicJobs" component={MechanicJobsScreen} options={{ title: 'Jobs' }} />
      <Tab.Screen
        name="MechanicEarnings"
        component={MechanicEarningsScreen}
        options={{ title: 'Earnings' }}
      />
      <Tab.Screen name="MechanicProfile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}
