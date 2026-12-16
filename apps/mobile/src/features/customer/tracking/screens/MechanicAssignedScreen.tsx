import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Linking, StyleSheet, Vibration, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { NumberPlate } from '../../../../components/NumberPlate';
import { ProCard } from '../../../../components/ProCard';
import { serviceIcons } from '../../../../components/ServiceIcon';
import { Button, Screen, Skeleton, Text } from '../../../../components/ui';
import { useReducedMotion, useTheme } from '../../../../theme';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { StartCodeCard } from '../StartCodeCard';

/** Full-screen lime "Mechanic found" moment that fades into the pro card. */
function FoundFlash() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [fade] = useState(() => new Animated.Value(1));
  const [gone, setGone] = useState(reduced);
  useEffect(() => {
    if (reduced) return;
    Vibration.vibrate([0, 60, 80, 60]);
    Animated.sequence([
      Animated.delay(1100),
      Animated.timing(fade, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]).start(() => setGone(true));
  }, [reduced, fade]);
  if (gone) return null;
  return (
    <Animated.View
      testID="found-flash"
      pointerEvents="none"
      style={[styles.flash, { backgroundColor: colors.accent, opacity: fade }]}
    >
      <View style={[styles.flashDot, { backgroundColor: colors.bgInverse }]}>
        <Check size={44} color={colors.accent} strokeWidth={2.8} />
      </View>
      <Text variant="display" color="onAccent" align="center">
        Mechanic{'\n'}found
      </Text>
    </Animated.View>
  );
}

export function MechanicAssignedScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const { data: job } = useFollowJobStatus();
  const { colors } = useTheme();
  const Icon = job ? serviceIcons[job.service.code] : null;

  return (
    <View style={styles.flex}>
      <Screen
        testID="screen-MechanicAssigned"
        footer={
          job ? (
            <Button
              testID="assigned-track"
              label="Track arrival"
              onPress={() => navigation.replace('Tracking', { jobId: job.id })}
            />
          ) : null
        }
      >
        <View>
          <Text variant="overline" color="secondary">
            Your mechanic
          </Text>
          <Text variant="h1">Meet your pro</Text>
        </View>
        {job?.mechanic ? (
          <ProCard
            mechanic={job.mechanic}
            onCall={() =>
              void Linking.openURL(`tel:${job.mechanic?.maskedPhone.replace(/\s/g, '')}`)
            }
          />
        ) : (
          <Skeleton height={220} radius={32} />
        )}
        {job ? (
          <View style={[styles.vehicle, { backgroundColor: colors.bgCard }]}>
            <View style={[styles.vIcon, { backgroundColor: colors.bgInverse }]}>
              {Icon ? <Icon size={22} color={colors.accent} /> : null}
            </View>
            <View style={styles.flex}>
              <Text variant="overline" color="secondary">
                Your vehicle
              </Text>
              <Text variant="bodyStrong" numberOfLines={2}>
                {job.vehicle.brand} {job.vehicle.model} · {job.service.name}
              </Text>
            </View>
            <NumberPlate plate={job.vehicle.plateNumber} size="sm" testID="vehicle-plate" />
          </View>
        ) : null}
        {job?.startOtp ? <StartCodeCard code={job.startOtp} /> : null}
      </Screen>
      {job?.mechanic ? <FoundFlash /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  vehicle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[4],
    borderRadius: radius.lg,
  },
  vIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flash: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[6],
  },
  flashDot: {
    width: 104,
    height: 104,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
