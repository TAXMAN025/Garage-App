import { iconSize, layout, radius } from '@garage/ui-tokens';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../../theme';

export interface IconButtonProps {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  tone?: 'default' | 'primary' | 'danger';
  testID?: string;
}

/** 48×48 round icon button (touch target rule). `label` is the accessibility name. */
export function IconButton({
  icon: Icon,
  label,
  onPress,
  tone = 'default',
  testID,
}: IconButtonProps) {
  const { colors } = useTheme();
  const bg =
    tone === 'primary' ? colors.primary : tone === 'danger' ? colors.danger : colors.bgTint;
  const fg = tone === 'default' ? colors.primary : colors.textOnPrimary;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: bg }, pressed && styles.pressed]}
    >
      <Icon size={iconSize.default} color={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
});
