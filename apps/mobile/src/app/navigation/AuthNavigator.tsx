import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RolePickerScreen } from '../../features/auth/screens/RolePickerScreen';
import { WelcomeScreen } from '../../features/auth/screens/WelcomeScreen';
import type { AuthStackParamList } from './types';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
      <Stack.Screen name="RolePicker" component={RolePickerScreen} options={{ title: 'Sign up' }} />
    </Stack.Navigator>
  );
}
