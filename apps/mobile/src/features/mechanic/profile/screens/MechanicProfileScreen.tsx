import { radius, space } from '@garage/ui-tokens';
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
import { ProCard } from '../../../../components/ProCard';
import { Button, ListRow, Screen, Skeleton, Text } from '../../../../components/ui';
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
      <Text variant="h1">Your profile</Text>
      {p ? (
        <ProCard mechanic={p} flip={false} plateLabel="Your bike" testID="mechanic-pro-card">
          <View style={styles.chips}>
            {p.skills.map((sk) => (
              <View key={sk.id} style={[styles.chip, { borderColor: colors.accent }]}>
                <Text variant="label" color="accent">
                  {sk.name}
                </Text>
              </View>
            ))}
            {p.vehicleTypes.map((t) => (
              <View key={t} style={[styles.chip, { borderColor: colors.bgInverseRaised }]}>
                <Text variant="label" color="inverse">
                  {vehicleTypeLabel[t]}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="caption" color="inverseSecondary">
            {Math.round(p.acceptanceRate * 100)}% of offers accepted
            {p.homeArea ? ` · works from ${p.homeArea}` : ''}
          </Text>
        </ProCard>
      ) : (
        <Skeleton height={240} radius={32} />
      )}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: {
    paddingHorizontal: space[3],
    paddingVertical: space[1] + 2,
    borderRadius: radius.full,
    borderWidth: 1.5,
  },
});
