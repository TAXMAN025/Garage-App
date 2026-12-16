import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  FileCheck,
  LifeBuoy,
  Settings,
  Star,
  UserRound,
  Wallet,
  LogOut,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { Avatar, Button, ListRow, Screen, Text } from '../../../../components/ui';
import { useAuthStore } from '../../../auth/store';
import { vehicleTypeLabel } from '../../../customer/vehicles/labels';
import { useAvailability } from '../../availability';
import { useMechanicProfile } from '../api';
import { useTheme } from '../../../../theme';

export function MechanicProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MechanicStackParamList>>();
  const signOut = useAuthStore((s) => s.signOut);
  const setOnline = useAvailability((s) => s.setOnline);
  const profile = useMechanicProfile();
  const p = profile.data;
  const { colors } = useTheme();

  return (
    <Screen testID="screen-MechanicProfile" safeTop>
      <View style={styles.head}>
        <Avatar name={p?.name ?? 'Mechanic'} size={72} />
        <View style={styles.flex}>
          <Text variant="h1">{p?.name ?? '…'}</Text>
          {p ? (
            <Text color="secondary">
              <Star size={14} color={colors.mark} fill={colors.mark} /> {p.ratingAvg.toFixed(1)} ·{' '}
              {p.jobsCompleted} jobs · {Math.round(p.acceptanceRate * 100)}% accepted
            </Text>
          ) : null}
          {p ? (
            <Text variant="caption" color="secondary">
              {p.skills.map((s) => s.name).join(', ')} ·{' '}
              {p.vehicleTypes.map((t) => vehicleTypeLabel[t]).join(', ')}
            </Text>
          ) : null}
        </View>
      </View>
      <ListRow
        icon={UserRound}
        title="Edit profile"
        onPress={() => navigation.navigate('EditProfile')}
      />
      <ListRow
        icon={Star}
        title="Ratings & reviews"
        onPress={() => navigation.navigate('Ratings')}
        testID="profile-ratings"
      />
      <ListRow
        icon={FileCheck}
        title="Documents"
        onPress={() => navigation.navigate('DocumentStatus')}
        testID="profile-documents"
      />
      <ListRow
        icon={Wallet}
        title="Payouts & bank"
        onPress={() => navigation.navigate('Payouts')}
      />
      <ListRow icon={Settings} title="Settings" onPress={() => navigation.navigate('Settings')} />
      <ListRow icon={LifeBuoy} title="Help & support" onPress={() => navigation.navigate('Help')} />
      <Button
        testID="logout-MechanicProfile"
        label="Log out"
        icon={LogOut}
        variant="dangerSoft"
        onPress={() => {
          setOnline(false);
          signOut();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingBottom: space[2] },
});
