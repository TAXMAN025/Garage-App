import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../../../components/ui';
import { PlaceholderScreen } from '../../../components/PlaceholderScreen';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { DevRoleSwitch } from '../components/DevRoleSwitch';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  return (
    <PlaceholderScreen
      testID="screen-welcome"
      safeTop
      title="Garage"
      subtitle="Roadside help in Surat. Phone/email OTP login arrives in P0.5."
    >
      <Button
        testID="welcome-get-started"
        label="Get started"
        onPress={() => navigation.navigate('RolePicker')}
      />
      <DevRoleSwitch />
    </PlaceholderScreen>
  );
}
