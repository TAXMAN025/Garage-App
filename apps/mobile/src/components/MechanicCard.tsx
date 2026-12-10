import type { MechanicSummary } from '@garage/shared-types';
import { colors as palette, radius, space } from '@garage/ui-tokens';
import { MessageCircle, Phone, Star } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { Avatar, Card, IconButton, Text } from './ui';

interface Props {
  mechanic: MechanicSummary;
  etaMinutes?: number | null;
  onCall?: () => void;
  onChat?: () => void;
}

/** Avatar 56, name, ★ rating in warning colour, ETA chip, call + chat. */
export function MechanicCard({ mechanic, etaMinutes, onCall, onChat }: Props) {
  const { colors } = useTheme();
  return (
    <Card testID="mechanic-card" style={styles.card}>
      <Avatar name={mechanic.name} uri={mechanic.avatarUrl} />
      <View style={styles.info}>
        <Text variant="h3">{mechanic.name}</Text>
        <View style={styles.meta}>
          <Star size={14} color={palette.sun[500]} fill={palette.sun[500]} />
          <Text variant="caption" color="secondary">
            {mechanic.ratingAvg.toFixed(1)} · {mechanic.jobsCompleted} jobs
          </Text>
        </View>
        {mechanic.vehicleNumber ? (
          <Text variant="caption" color="secondary">
            {mechanic.vehicleNumber}
          </Text>
        ) : null}
        {etaMinutes != null ? (
          <View style={[styles.eta, { backgroundColor: colors.selected }]}>
            <Text variant="label" color="brand">
              {etaMinutes} min away
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.actions}>
        <IconButton
          icon={Phone}
          label={`Call ${mechanic.name}`}
          onPress={onCall}
          testID="call-mechanic"
        />
        <IconButton icon={MessageCircle} label={`Chat with ${mechanic.name}`} onPress={onChat} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  info: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  eta: {
    alignSelf: 'flex-start',
    marginTop: space[1],
    paddingHorizontal: space[2],
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  actions: { gap: space[2] },
});
