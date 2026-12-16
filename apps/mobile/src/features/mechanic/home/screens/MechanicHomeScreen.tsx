import { formatPaise } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bell, ChevronRight, MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { NumberPlate } from '../../../../components/NumberPlate';
import { SlideToConfirm } from '../../../../components/SlideToConfirm';
import {
  Avatar,
  Button,
  IconButton,
  QueryState,
  Screen,
  StatusPill,
  Text,
} from '../../../../components/ui';
import { useMockSettings } from '../../../../mocks';
import { useReducedMotion, useTheme } from '../../../../theme';
import { useAuthStore } from '../../../auth/store';
import { mechanicRoutesForStatus } from '../../active-job/liveRoutes';
import { useMechanicActiveJob } from '../../active-job/useMechanicJob';
import { useOnlineToggle } from '../../dispatch/useOnlineToggle';
import { isLive } from '../../../../services/dataSource';
import { useEarnings } from '../../earnings/api';
import { useSubscription } from '../../subscription/api';

const AUTO_OFFER_MS = 6000;

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const planLabel = (s: { active: boolean; endsAt: string | null; daysLeft: number }) =>
  s.active && s.endsAt
    ? `Garage Pro plan, until ${shortDate(s.endsAt)}, ${s.daysLeft} days left`
    : 'Garage Pro plan ended. Renew for ₹799';

/** Lime dot with a ring pulsing out of it, like a radar ping (steady with reduced motion). */
function RadarDot() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: 1600, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, t]);
  return (
    <View style={styles.radar} accessibilityElementsHidden>
      <Animated.View
        style={[
          styles.radarRing,
          {
            borderColor: colors.accent,
            opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
            transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.2] }) }],
          },
        ]}
      />
      <View style={[styles.radarDot, { backgroundColor: colors.accent }]} />
    </View>
  );
}

/** Black duty card: off duty → slide to go online; on duty → radar + go offline. */
function DutyCard({
  isOnline,
  busy,
  hasJob,
  planEnded,
  onToggle,
  onRenew,
}: {
  isOnline: boolean;
  busy: boolean;
  hasJob: boolean;
  /** No active plan: going online is replaced by Renew. */
  planEnded: boolean;
  onToggle: (on: boolean) => void;
  onRenew: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View testID="online-card" style={[styles.duty, { backgroundColor: colors.bgInverse }]}>
      <View style={styles.dutyTop}>
        <View style={[styles.chip, { backgroundColor: colors.bgInverseRaised }]}>
          <View
            style={[
              styles.dot,
              { backgroundColor: isOnline ? colors.accent : colors.textInverseSecondary },
            ]}
          />
          <Text variant="label" color="inverse">
            {isOnline ? 'On duty' : 'Off duty'}
          </Text>
        </View>
        <View style={[styles.chip, { backgroundColor: colors.bgInverseRaised }]}>
          <MapPin size={14} color={colors.accent} />
          <Text variant="label" color="inverse">
            {isOnline ? 'Location shared' : 'Location private'}
          </Text>
        </View>
      </View>
      <Text variant="hero" color="inverse">
        {isOnline ? "You're live." : 'Ready to'}
        {'\n'}
        <Text variant="hero" color="accent">
          {isOnline ? 'Jobs incoming.' : 'roll out?'}
        </Text>
      </Text>
      {isOnline ? (
        <>
          {!hasJob ? (
            <View style={styles.looking}>
              <RadarDot />
              <Text color="inverse">Looking for jobs near you…</Text>
            </View>
          ) : null}
          <Button
            testID="online-off"
            label="Go offline"
            variant="ghostInverse"
            loading={busy}
            onPress={() => onToggle(false)}
          />
        </>
      ) : planEnded ? (
        <>
          <Text color="inverseSecondary">
            Your plan has ended. Renew for ₹799 to go online and get job requests.
          </Text>
          <Button testID="plan-renew-duty" label="Renew plan" onPress={onRenew} />
        </>
      ) : (
        <>
          <Text color="inverseSecondary">
            Go online to get job requests nearby. Your location is shared only while you're online.
          </Text>
          <SlideToConfirm
            testID="online-toggle"
            label="Slide to go online"
            tone="light"
            loading={busy}
            onConfirm={() => onToggle(true)}
          />
        </>
      )}
    </View>
  );
}

export function MechanicHomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MechanicStackParamList>>();
  const name = useAuthStore((s) => s.session?.name ?? '');
  const { isOnline, toggle, busy } = useOnlineToggle();
  const autoSimulate = useMockSettings((s) => s.autoSimulate);
  const earnings = useEarnings('day');
  const plan = useSubscription();
  const active = useMechanicActiveJob();
  const { colors } = useTheme();
  const job =
    active.data && mechanicRoutesForStatus[active.data.status].length ? active.data : null;

  // Mock: an offer arrives a few seconds after going online.
  useEffect(() => {
    if (!isOnline || job || !autoSimulate || isLive('dispatch')) return;
    const t = setTimeout(() => navigation.navigate('IncomingOffer'), AUTO_OFFER_MS);
    return () => clearTimeout(t);
  }, [isOnline, job, autoSimulate, navigation]);

  return (
    <Screen testID="screen-MechanicHome" safeTop>
      <View style={styles.header}>
        <View style={[styles.hello, { backgroundColor: colors.bgCard }]}>
          <Avatar name={name || 'Mechanic'} size={40} />
          <View>
            <Text variant="bodyStrong">{name ? name.split(' ')[0] : 'Hello'}</Text>
            <Text variant="caption" color="secondary">
              {isOnline ? 'Online' : 'Offline'}
            </Text>
          </View>
        </View>
        <View style={styles.flex} />
        <IconButton
          icon={Bell}
          label="Notifications"
          onPress={() => navigation.navigate('Notifications')}
        />
      </View>

      <DutyCard
        isOnline={isOnline}
        busy={busy}
        hasJob={!!job}
        planEnded={plan.data ? !plan.data.active : false}
        onToggle={(on) => void toggle(on)}
        onRenew={() => navigation.navigate('Subscription')}
      />

      {job ? (
        <Pressable
          testID="mechanic-active-job"
          accessibilityRole="button"
          onPress={() =>
            navigation.navigate(mechanicRoutesForStatus[job.status][0] ?? 'JobNavigate', {
              jobId: job.id,
            })
          }
          style={({ pressed }) => [
            styles.jobCard,
            { backgroundColor: colors.bgCard, borderColor: colors.textPrimary },
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.jobText}>
            <View style={styles.jobTop}>
              <StatusPill status={job.status} />
              <NumberPlate plate={job.vehicle.plateNumber} size="sm" />
            </View>
            <Text variant="h2">{job.service.name}</Text>
            <Text color="secondary" numberOfLines={2}>
              {job.pickup.address}
            </Text>
          </View>
          <View style={[styles.go, { backgroundColor: colors.bgInverse }]}>
            <ChevronRight size={22} color={colors.accent} />
          </View>
        </Pressable>
      ) : null}

      <Text variant="h2">Today</Text>
      <QueryState query={earnings} skeletonRows={1} testID="today">
        {(e) => (
          <View style={styles.stats}>
            <View style={[styles.stat, { backgroundColor: colors.accent }]}>
              <Text variant="overline" color="onAccent">
                Earned
              </Text>
              <Text variant="display" color="onAccent" tabular testID="today-net">
                {formatPaise(e.net)}
              </Text>
            </View>
            <View style={[styles.stat, { backgroundColor: colors.bgCard }]}>
              <Text variant="overline" color="secondary">
                Jobs
              </Text>
              <Text variant="display" tabular>
                {e.jobs}
              </Text>
            </View>
          </View>
        )}
      </QueryState>
      {plan.data ? (
        <Pressable
          testID="plan-tile"
          accessibilityRole="button"
          accessibilityLabel={planLabel(plan.data)}
          onPress={() => navigation.navigate('Subscription')}
          style={({ pressed }) => [
            styles.stat,
            styles.wide,
            { backgroundColor: colors.bgInverse },
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.flex}>
            <Text variant="overline" color="inverseSecondary">
              Garage Pro plan
            </Text>
            <Text variant="h2" color={plan.data.active ? 'inverse' : 'accent'}>
              {plan.data.active && plan.data.endsAt
                ? `Until ${shortDate(plan.data.endsAt)}`
                : 'Ended'}
            </Text>
            <Text variant="caption" color="inverseSecondary">
              {plan.data.active
                ? plan.data.canPurchase
                  ? `${plan.data.daysLeft} days left · Renew now`
                  : `${plan.data.daysLeft} days left`
                : 'Renew for ₹799'}
            </Text>
          </View>
          <ChevronRight size={22} color={colors.accent} />
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  hello: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[1] + 2,
    paddingLeft: space[1] + 2,
    paddingRight: space[5],
    borderRadius: radius.full,
  },
  duty: { borderRadius: radius.xl, padding: space[5], gap: space[4] },
  dutyTop: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1] + 2,
    paddingHorizontal: space[3],
    paddingVertical: space[1] + 2,
    borderRadius: radius.full,
  },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  looking: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  radar: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  radarRing: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 2,
  },
  radarDot: { width: 12, height: 12, borderRadius: radius.full },
  jobCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[4],
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  jobText: { flex: 1, gap: space[1] },
  jobTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  go: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  stat: {
    flexGrow: 1,
    flexBasis: '40%',
    gap: space[1],
    padding: space[4],
    borderRadius: radius.lg,
  },
  wide: { flexBasis: '100%', flexDirection: 'row', alignItems: 'center' },
});
