import { formatPaise } from '@garage/shared-types';
import { radius, space, tones } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bell, ChevronRight, Radar } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { PulseRing } from '../../../../components/PulseRing';
import {
  Avatar,
  Card,
  IconButton,
  QueryState,
  Screen,
  StatusPill,
  Text,
} from '../../../../components/ui';
import { useMockSettings } from '../../../../mocks';
import { shadow, useTheme } from '../../../../theme';
import { useAuthStore } from '../../../auth/store';
import { mechanicRoutesForStatus } from '../../active-job/liveRoutes';
import { useMechanicActiveJob } from '../../active-job/useMechanicJob';
import { useOnlineToggle } from '../../dispatch/useOnlineToggle';
import { isLive } from '../../../../services/dataSource';
import { useEarnings } from '../../earnings/api';

const AUTO_OFFER_MS = 6000;

export function MechanicHomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MechanicStackParamList>>();
  const name = useAuthStore((s) => s.session?.name ?? '');
  const { isOnline, toggle, busy } = useOnlineToggle();
  const autoSimulate = useMockSettings((s) => s.autoSimulate);
  const earnings = useEarnings('day');
  const active = useMechanicActiveJob();
  const { colors } = useTheme();
  const { scheme } = useTheme();
  const tile = (t: keyof typeof tones) => (scheme === 'dark' ? colors.bgCard : tones[t].bg);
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
        <View
          style={[styles.hello, { backgroundColor: colors.bgCard }, shadow('card', colors.shadow)]}
        >
          <Avatar name={name || 'Mechanic'} size={40} />
          <View>
            <Text variant="bodyStrong">{name ? name.split(' ')[0] : 'Hello'}</Text>
            <View style={styles.statusLine}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: isOnline ? colors.success : colors.textSecondary },
                ]}
              />
              <Text variant="caption" color="secondary">
                {isOnline ? 'Online' : 'Offline'}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.flex} />
        <IconButton
          icon={Bell}
          label="Notifications"
          onPress={() => navigation.navigate('Notifications')}
        />
      </View>
      <Text variant="display">
        {isOnline ? "You're online" : "You're offline"}
        {'\n'}
        <Text variant="display" color="brand">
          {isOnline ? "we'll ping you for jobs." : 'ready when you are.'}
        </Text>
      </Text>
      <Card
        testID="online-card"
        style={[
          styles.toggle,
          isOnline && { backgroundColor: colors.primary, ...shadow('float', colors.primary) },
        ]}
      >
        <View style={styles.flex}>
          <Text variant="h3" color={isOnline ? 'onPrimary' : 'primary'}>
            {isOnline ? 'Receiving jobs' : 'Go online to get jobs'}
          </Text>
          <Text variant="caption" color={isOnline ? 'onPrimary' : 'secondary'}>
            {isOnline
              ? 'Your location is shared while online.'
              : 'Location is not shared while offline.'}
          </Text>
        </View>
        <Switch
          testID="online-toggle"
          accessibilityLabel="Online"
          value={isOnline}
          disabled={busy}
          onValueChange={(on) => void toggle(on)}
          trackColor={{ true: colors.accent, false: colors.border }}
          thumbColor={colors.bgCard}
          style={styles.switch}
        />
      </Card>
      {job ? (
        <Card
          testID="mechanic-active-job"
          onPress={() =>
            navigation.navigate(mechanicRoutesForStatus[job.status][0] ?? 'JobNavigate', {
              jobId: job.id,
            })
          }
          style={[styles.row, { borderColor: colors.primary, borderWidth: 2 }]}
        >
          <View style={styles.flex}>
            <StatusPill status={job.status} />
            <Text variant="h2">{job.service.name}</Text>
            <Text color="secondary">{job.pickup.address}</Text>
          </View>
          <View style={[styles.go, { backgroundColor: colors.primary }]}>
            <ChevronRight size={22} color={colors.textOnPrimary} />
          </View>
        </Card>
      ) : isOnline ? (
        <View style={styles.waiting}>
          <PulseRing>
            <Radar size={36} color={colors.textOnPrimary} />
          </PulseRing>
          <Text color="secondary" align="center">
            Looking for jobs near you…
          </Text>
        </View>
      ) : null}
      <Text variant="h2">Today</Text>
      <QueryState query={earnings} skeletonRows={1} testID="today">
        {(e) => (
          <View style={styles.stats}>
            <Card style={[styles.stat, { backgroundColor: tile('lime') }]}>
              <Text variant="caption" color="secondary">
                Earned
              </Text>
              <Text variant="h1" tabular testID="today-net">
                {formatPaise(e.net)}
              </Text>
            </Card>
            <Card style={[styles.stat, { backgroundColor: tile('paper') }]}>
              <Text variant="caption" color="secondary">
                Jobs
              </Text>
              <Text variant="h1" tabular>
                {e.jobs}
              </Text>
            </Card>
            <Card
              style={[styles.stat, styles.wide, { backgroundColor: tile('paper') }]}
              onPress={() => navigation.navigate('MechanicTabs', { screen: 'MechanicEarnings' })}
            >
              <Text variant="caption" color="secondary">
                Cash commission owed
              </Text>
              <Text variant="h3" tabular color={e.cashOwed ? 'warning' : 'primary'}>
                {formatPaise(e.cashOwed)}
              </Text>
            </Card>
          </View>
        )}
      </QueryState>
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
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[5] },
  go: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switch: { transform: [{ scale: 1.3 }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  waiting: { alignItems: 'center', gap: space[2] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  stat: { flexGrow: 1, flexBasis: '40%', gap: space[1], shadowOpacity: 0, elevation: 0 },
  wide: { flexBasis: '100%' },
});
