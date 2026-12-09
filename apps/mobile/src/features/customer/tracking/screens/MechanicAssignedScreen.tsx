import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CircleCheck } from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { MechanicCard } from '../../../../components/MechanicCard';
import { Button, Screen, Skeleton, Text } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { StartCodeCard } from '../StartCodeCard';

export function MechanicAssignedScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const { data: job } = useFollowJobStatus();
  const { colors } = useTheme();

  return (
    <Screen
      testID="screen-MechanicAssigned"
      footer={
        job ? (
          <Button
            testID="assigned-track"
            label="Track on map"
            onPress={() => navigation.replace('Tracking', { jobId: job.id })}
          />
        ) : null
      }
    >
      <View style={styles.hero}>
        <CircleCheck size={48} color={colors.success} />
        <Text variant="h1" align="center">
          Mechanic on the way
        </Text>
      </View>
      {job?.mechanic ? (
        <MechanicCard
          mechanic={job.mechanic}
          etaMinutes={job.etaMinutes}
          onCall={() => void Linking.openURL(`tel:${job.mechanic?.maskedPhone.replace(/\s/g, '')}`)}
        />
      ) : (
        <Skeleton height={96} radius={12} />
      )}
      {job?.startOtp ? <StartCodeCard code={job.startOtp} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space[2], paddingVertical: space[4] },
});
