import { formatPaise, type Service } from '@garage/shared-types';
import { iconSize, radius, serviceTones, space, tones } from '@garage/ui-tokens';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { serviceIcons } from './ServiceIcon';
import { Text } from './ui';

/** Service tile: paper-grey (one lime) tile, lime icon in a black square, name and "from ₹299". */
export function ServiceTile({
  service,
  onPress,
  selected,
  wide,
}: {
  service: Service;
  onPress: () => void;
  selected?: boolean;
  /** Full-width row layout (used for the odd last tile). */
  wide?: boolean;
}) {
  const { colors, scheme } = useTheme();
  const Icon = serviceIcons[service.code];
  const tone = tones[serviceTones[service.code] ?? 'paper'];
  const bg = scheme === 'dark' ? colors.bgCard : tone.bg;
  return (
    <Pressable
      testID={`service-${service.code}`}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={`${service.name}, from ${formatPaise(service.fromPrice)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        wide && styles.wide,
        { backgroundColor: bg },
        selected && { borderColor: colors.primary, borderWidth: 2 },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.icon, { backgroundColor: colors.bgInverse }]}>
        <Icon size={iconSize.default} color={colors.accent} />
      </View>
      <View style={wide ? styles.wideText : styles.text}>
        <Text variant="h3">{service.name}</Text>
        <Text
          variant="caption"
          color={scheme === 'dark' || tone.bg === colors.bgCard ? 'secondary' : 'onAccent'}
          tabular
        >
          from {formatPaise(service.fromPrice)}
        </Text>
      </View>
    </Pressable>
  );
}

export function ServiceGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: space[4],
    padding: space[4],
    borderRadius: radius.lg,
    minHeight: 132,
    justifyContent: 'space-between',
  },
  wide: { flexBasis: '100%', minHeight: 0, flexDirection: 'row', alignItems: 'center' },
  text: { gap: 2 },
  wideText: { flex: 1, gap: 2 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
