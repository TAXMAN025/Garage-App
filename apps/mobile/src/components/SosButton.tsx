import { componentSize, radius } from '@garage/ui-tokens';
import { Siren } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { shadow, useTheme } from '../theme';
import { Text } from './ui';

/** 56 round FAB, always danger (never blue). */
export function SosButton({ onPress, style }: { onPress: () => void; style?: object }) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID="sos-button"
      accessibilityRole="button"
      accessibilityLabel="SOS emergency"
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: colors.danger, opacity: pressed ? 0.85 : 1 },
        shadow('sheet', colors.shadow),
        style,
      ]}
    >
      <Siren size={20} color={colors.textOnPrimary} />
      <Text variant="overline" color="onPrimary">
        SOS
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    width: componentSize.sosButton,
    height: componentSize.sosButton,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
