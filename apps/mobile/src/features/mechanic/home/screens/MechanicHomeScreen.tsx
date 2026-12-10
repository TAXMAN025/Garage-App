import { formatPaise } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bell, ChevronRight, Radar } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { PulseRing } from '../../../../components/PulseRing';
import { Card, IconButton, QueryState, Screen, StatusPill, Text } from '../../../../components/ui';
import { useMockSettings } from '../../../../mocks';
import { useTheme } from '../../../../theme';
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
        <View style={styles.flex}>
          <Text color="secondary">Hi{name ? `, ${name.split(' ')[0]}` : ''}</Text>
          <Text variant="h1">{isOnline ? "You're online" : "You're offline"}</Text>
        </View>
        <IconButton
          icon={Bell}
          label="Notifications"
          onPress={() => navigation.navigate('Notifications')}
        />
      </View>
      <Card
        testID="online-card"
        style={[
          styles.toggle,
          {
            backgroundColor: isOnline ? colors.successBg : colors.bgCard,
            borderColor: isOnline ? colors.success : colors.border,
          },
        ]}
      >
        <View style={styles.flex}>
          <Text variant="h3" style={{ color: isOnline ? colors.onStatusBg : colors.textPrimary }}>
            {isOnline ? 'Receiving jobs' : 'Go online to get jobs'}
          </Text>
          <Text
            variant="caption"
            style={{ color: isOnline ? colors.onStatusBg : colors.textSecondary }}
          >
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
          trackColor={{ true: colors.success, false: colors.border }}
          style={styles.switch}
        />
      </Card>
      {job ? (
        <Card
          variant="tint"
          testID="mechanic-active-job"
          onPress={() =>
            navigation.navigate(mechanicRoutesForStatus[job.status][0] ?? 'JobNavigate', {
              jobId: job.id,
            })
          }
          style={styles.row}
        >
          <View style={styles.flex}>
            <StatusPill status={job.status} />
            <Text variant="h3">{job.service.name}</Text>
            <Text color="secondary">{job.pickup.address}</Text>
          </View>
          <ChevronRight size={24} color={colors.primary} />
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
            <Card style={styles.stat}>
              <Text variant="caption" color="secondary">
                Earned
              </Text>
              <Text variant="h1" tabular testID="today-net">
                {formatPaise(e.net)}
              </Text>
            </Card>
            <Card style={styles.stat}>
              <Text variant="caption" color="secondary">
                Jobs
              </Text>
              <Text variant="h1" tabular>
                {e.jobs}
              </Text>
            </Card>
            <Card
              style={[styles.stat, styles.wide]}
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
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    borderWidth: 1.5,
    borderRadius: radius.md,
  },
  switch: { transform: [{ scale: 1.3 }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  waiting: { alignItems: 'center', gap: space[2] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  stat: { flexGrow: 1, flexBasis: '40%', gap: space[1] },
  wide: { flexBasis: '100%' },
});
