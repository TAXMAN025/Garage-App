import { formatPaise, type Service } from '@garage/shared-types';
import { iconSize, radius, space } from '@garage/ui-tokens';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { serviceIcons } from './ServiceIcon';
import { Card, Text } from './ui';

/** 2-column grid tile: 32 icon in a blue-100 circle, h3 name, "from ₹299". */
export function ServiceTile({
  service,
  onPress,
  selected,
}: {
  service: Service;
  onPress: () => void;
  selected?: boolean;
}) {
  const { colors } = useTheme();
  const Icon = serviceIcons[service.code];
  return (
    <Card
      testID={`service-${service.code}`}
      variant={selected ? 'selected' : 'default'}
      onPress={onPress}
      style={styles.tile}
    >
      <View style={[styles.icon, { backgroundColor: colors.bgTint }]}>
        <Icon size={iconSize.tile} color={colors.primary} />
      </View>
      <Text variant="h3">{service.name}</Text>
      <Text variant="caption" color="secondary" tabular>
        from {formatPaise(service.fromPrice)}
      </Text>
    </Card>
  );
}

export function ServiceGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  tile: { flexBasis: '47%', flexGrow: 1, gap: space[2] },
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
