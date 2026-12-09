import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Car, LifeBuoy, MapPin, Settings, UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { Avatar, Button, ListRow, Screen, Text } from '../../../../components/ui';
import { customerUser } from '../../../../mocks';
import { useAuthStore } from '../../../auth/store';

export function CustomerProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const session = useAuthStore((s) => s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const name = session?.name ?? 'Customer';

  return (
    <Screen testID="screen-CustomerProfile" safeTop>
      <View style={styles.head}>
        <Avatar name={name} size={72} />
        <View style={styles.flex}>
          <Text variant="h1">{name}</Text>
          <Text color="secondary">{customerUser.phone?.replace(/^\+91/, '+91 ')}</Text>
        </View>
      </View>
      <ListRow
        icon={UserRound}
        title="Edit profile"
        onPress={() => navigation.navigate('EditProfile')}
        testID="profile-edit"
      />
      <ListRow icon={Car} title="My vehicles" onPress={() => navigation.navigate('Vehicles')} />
      <ListRow
        icon={MapPin}
        title="Saved addresses"
        onPress={() => navigation.navigate('Addresses')}
      />
      <ListRow
        icon={Settings}
        title="Settings"
        onPress={() => navigation.navigate('Settings')}
        testID="profile-settings"
      />
      <ListRow
        icon={LifeBuoy}
        title="Help & support"
        onPress={() => navigation.navigate('Help')}
        testID="profile-help"
      />
      <Button testID="logout-CustomerProfile" label="Log out" variant="danger" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingBottom: space[2] },
});
