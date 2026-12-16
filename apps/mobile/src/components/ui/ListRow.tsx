import { iconSize, layout, radius, space } from '@garage/ui-tokens';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { shadow, useTheme } from '../../theme';
import { Text } from './Text';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  /** Right side: a value, a pill, or nothing (chevron when pressable). */
  right?: ReactNode;
  onPress?: () => void;
  testID?: string;
}

export function ListRow({ title, subtitle, icon: Icon, right, onPress, testID }: ListRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.bgTint : colors.bgCard },
        shadow('card', colors.shadow),
      ]}
    >
      {Icon ? (
        <View style={[styles.icon, { backgroundColor: colors.bgInverse }]}>
          <Icon size={iconSize.inline} color={colors.accent} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? (
          <Text variant="caption" color="secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ??
        (onPress ? <ChevronRight size={iconSize.inline} color={colors.textSecondary} /> : null)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    paddingHorizontal: layout.cardPadding,
    paddingVertical: space[3],
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
});
