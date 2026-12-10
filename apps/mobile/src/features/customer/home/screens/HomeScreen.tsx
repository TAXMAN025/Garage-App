import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BadgeCheck, Bell, Car, ChevronRight, MapPin, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { ServiceGrid, ServiceTile } from '../../../../components/ServiceTile';
import { SosButton } from '../../../../components/SosButton';
import {
  Avatar,
  BottomSheet,
  Button,
  Card,
  IconButton,
  ListRow,
  QueryState,
  Screen,
  Skeleton,
  StatusPill,
  Text,
} from '../../../../components/ui';
import { shadow, useTheme } from '../../../../theme';
import { useAuthStore } from '../../../auth/store';
import { useBookingStore } from '../../booking/store';
import { usePhoneGate } from '../../booking/usePhoneGate';
import { useServices } from '../../catalogue/api';
import { useActiveJob } from '../../jobs/api';
import { isLiveStatus, routesForStatus } from '../../jobs/liveRoutes';

type Nav = NativeStackNavigationProp<CustomerStackParamList>;

const SUPPORT_PHONE = 'tel:+912612000000';
const EMERGENCY_PHONE = 'tel:112';

function ActiveJobBanner() {
  const navigation = useNavigation<Nav>();
  const { colors } = useTheme();
  const { data: job, isPending } = useActiveJob();
  if (isPending) return <Skeleton height={88} radius={12} />;
  if (!job || !isLiveStatus(job.status)) return null;
  const target = routesForStatus[job.status][0] ?? 'Tracking';
  const line =
    job.status === 'searching'
      ? 'Finding a mechanic near you…'
      : job.mechanic
        ? `${job.mechanic.name}${job.etaMinutes ? ` · ${job.etaMinutes} min away` : ''}`
        : job.service.name;
  return (
    <Card
      testID="active-job-banner"
      onPress={() => navigation.navigate(target, { jobId: job.id })}
      style={[styles.banner, { backgroundColor: colors.primary }, shadow('float', colors.primary)]}
    >
      <View style={styles.bannerText}>
        <StatusPill status={job.status} />
        <Text variant="h2" color="onPrimary">
          {job.service.name}
        </Text>
        <Text color="onPrimary">{line}</Text>
      </View>
      <View style={[styles.bannerGo, { backgroundColor: colors.bgCard }]}>
        <ChevronRight size={22} color={colors.primary} />
      </View>
    </Card>
  );
}

/** Promo-style hero shown when there is no live job. */
function HelpHero({ onPress }: { onPress?: () => void }) {
  const { colors } = useTheme();
  const { data: job } = useActiveJob();
  if (job && isLiveStatus(job.status)) return null;
  return (
    <View
      testID="home-hero"
      style={[styles.hero, { backgroundColor: colors.primary }, shadow('float', colors.primary)]}
    >
      <View style={styles.heroBadges}>
        <View style={[styles.badge, { backgroundColor: colors.accent }]}>
          <ShieldCheck size={14} color={colors.onAccent} />
          <Text variant="label" style={{ color: colors.onAccent }}>
            Verified mechanics
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.primaryPressed }]}>
          <BadgeCheck size={14} color={colors.textOnPrimary} />
          <Text variant="label" color="onPrimary">
            Pay after the work
          </Text>
        </View>
      </View>
      <Text variant="h1" color="onPrimary">
        Stuck on the road?
      </Text>
      <Text color="onPrimary">
        A mechanic comes to you. Nothing extra starts until you approve the price.
      </Text>
      {onPress ? (
        <Button
          testID="home-hero-cta"
          label="Get help now"
          variant="secondary"
          block={false}
          onPress={onPress}
        />
      ) : null}
    </View>
  );
}

export function HomeScreen() {
  const navigation = useNavigation<Nav>();
  const phoneGate = usePhoneGate();
  const name = useAuthStore((s) => s.session?.name ?? '');
  const startBooking = useBookingStore((s) => s.update);
  const resetBooking = useBookingStore((s) => s.reset);
  const services = useServices();
  const [sos, setSos] = useState(false);
  const { colors } = useTheme();
  const breakdown = services.data?.find((s) => s.code === 'general_breakdown');
  const book = (serviceId: string) =>
    phoneGate(() => {
      resetBooking();
      startBooking({ serviceId });
      navigation.navigate('BookingVehicle', { serviceId });
    });

  return (
    <View style={styles.flex}>
      <Screen testID="screen-CustomerHome" safeTop contentStyle={styles.content}>
        <View style={styles.header}>
          <View
            style={[
              styles.hello,
              { backgroundColor: colors.bgCard },
              shadow('card', colors.shadow),
            ]}
          >
            <Avatar name={name || 'You'} size={40} />
            <View>
              <Text variant="bodyStrong">{name ? name.split(' ')[0] : 'Hello'}</Text>
              <Text variant="caption" color="secondary">
                Welcome back
              </Text>
            </View>
          </View>
          <View style={styles.flex} />
          <IconButton
            icon={Bell}
            label="Notifications"
            testID="home-notifications"
            onPress={() => navigation.navigate('Notifications')}
          />
        </View>
        <Text variant="display">
          Roadside help,{'\n'}
          <Text variant="display" color="brand">
            right where you are.
          </Text>
        </Text>
        <ActiveJobBanner />
        <HelpHero onPress={breakdown ? () => book(breakdown.id) : undefined} />
        <View style={styles.sectionHead}>
          <Text variant="h2">What do you need?</Text>
          <Text variant="caption" color="secondary">
            Prices include the visit fee
          </Text>
        </View>
        <QueryState query={services} skeletonRows={2} testID="services">
          {(list) => (
            <ServiceGrid>
              {list.map((s, i) => (
                <ServiceTile
                  key={s.id}
                  service={s}
                  wide={list.length % 2 === 1 && i === list.length - 1}
                  onPress={() => book(s.id)}
                />
              ))}
            </ServiceGrid>
          )}
        </QueryState>
        <Text variant="h2">Your garage</Text>
        <ListRow
          icon={Car}
          title="My vehicles"
          subtitle="Add or change your default"
          onPress={() => navigation.navigate('Vehicles')}
          testID="home-vehicles"
        />
        <ListRow
          icon={MapPin}
          title="Saved addresses"
          subtitle="Home, work and more"
          onPress={() => navigation.navigate('Addresses')}
        />
      </Screen>
      <SosButton onPress={() => setSos(true)} style={styles.sos} />
      <BottomSheet visible={sos} onClose={() => setSos(false)} title="Emergency help">
        <Text color="secondary">
          If anyone is hurt or in danger, call 112 first. Garage support can also stay on the line
          with you.
        </Text>
        <Button
          testID="sos-call-112"
          label="Call 112"
          variant="danger"
          onPress={() => void Linking.openURL(EMERGENCY_PHONE)}
        />
        <Button
          label="Call Garage support"
          variant="secondary"
          onPress={() => void Linking.openURL(SUPPORT_PHONE)}
        />
        <Text variant="caption" color="secondary">
          Your location is shared with support during an SOS call.
        </Text>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Room for the SOS button to float without covering the last row.
  content: { paddingBottom: space[9] + space[5] },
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
  banner: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  bannerText: { flex: 1, gap: space[1] },
  bannerGo: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { borderRadius: radius.lg, padding: space[5], gap: space[3] },
  heroBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    paddingHorizontal: space[3],
    paddingVertical: space[1] + 2,
    borderRadius: radius.full,
  },
  sectionHead: { gap: 2, marginTop: space[2] },
  sos: { position: 'absolute', right: space[4], bottom: space[5] },
});
