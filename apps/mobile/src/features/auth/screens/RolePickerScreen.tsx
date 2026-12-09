import { UserRole } from '@garage/shared-types';
import { layout } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ScrollView, StyleSheet } from 'react-native';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { ChoiceButton } from '../../../components/ChoiceButton';
import { Text } from '../../../components/ui';
import { useTheme } from '../../../theme';
import { useAuthStore } from '../store';

/** First step of login/signup: the role decides which account the phone or email logs into. */
export function RolePickerScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const setPendingRole = useAuthStore((s) => s.setPendingRole);
  const { colors } = useTheme();

  const pick = (role: UserRole) => {
    setPendingRole(role);
    navigation.navigate('Login');
  };

  return (
    <ScrollView
      testID="screen-RolePicker"
      style={{ backgroundColor: colors.bgScreen }}
      contentContainerStyle={styles.content}
    >
      <Text variant="h1">How will you use Garage?</Text>
      <ChoiceButton
        testID="role-customer"
        label="I need help"
        description="Book a mechanic for a puncture, battery, towing, fuel or breakdown"
        onPress={() => pick(UserRole.Customer)}
      />
      <ChoiceButton
        testID="role-mechanic"
        label="I'm a mechanic"
        description="Get nearby jobs once your KYC is approved"
        onPress={() => pick(UserRole.Mechanic)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: layout.cardGap },
});
