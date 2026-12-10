import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bell, Car, ChevronRight, MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { ServiceGrid, ServiceTile } from '../../../../components/ServiceTile';
import { SosButton } from '../../../../components/SosButton';
import {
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
import { useTheme } from '../../../../theme';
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
      variant="tint"
      onPress={() => navigation.navigate(target, { jobId: job.id })}
      style={styles.banner}
    >
      <View style={styles.bannerText}>
        <StatusPill status={job.status} />
        <Text variant="h3">{job.service.name}</Text>
        <Text color="secondary">{line}</Text>
      </View>
      <ChevronRight size={24} color={colors.primary} />
    </Card>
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

  return (
    <View style={styles.flex}>
      <Screen testID="screen-CustomerHome" safeTop>
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text color="secondary">Hello{name ? `, ${name.split(' ')[0]}` : ''}</Text>
            <Text variant="h1">What do you need?</Text>
          </View>
          <IconButton
            icon={Bell}
            label="Notifications"
            testID="home-notifications"
            onPress={() => navigation.navigate('Notifications')}
          />
        </View>
        <ActiveJobBanner />
        <QueryState query={services} skeletonRows={2} testID="services">
          {(list) => (
            <ServiceGrid>
              {list.map((s) => (
                <ServiceTile
                  key={s.id}
                  service={s}
                  onPress={() =>
                    phoneGate(() => {
                      resetBooking();
                      startBooking({ serviceId: s.id });
                      navigation.navigate('BookingVehicle', { serviceId: s.id });
                    })
                  }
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
  header: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  bannerText: { flex: 1, gap: space[1] },
  sos: { position: 'absolute', right: space[4], bottom: space[5] },
});
