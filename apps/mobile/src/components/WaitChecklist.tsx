import { radius, space } from '@garage/ui-tokens';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './ui';

const ITEMS = ['Hazard lights on', 'Moved to the side of the road', 'Standing away from traffic'];

/** "While you wait" safety checklist; ticks are local and just help the customer stay calm. */
export function WaitChecklist() {
  const { colors } = useTheme();
  const [ticked, setTicked] = useState<boolean[]>(() => ITEMS.map(() => false));
  return (
    <View testID="wait-checklist" style={[styles.card, { backgroundColor: colors.bgCard }]}>
      <Text variant="h3">While you wait</Text>
      {ITEMS.map((item, i) => (
        <Pressable
          key={item}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: ticked[i] }}
          onPress={() => setTicked((t) => t.map((v, j) => (j === i ? !v : v)))}
          style={styles.row}
          hitSlop={6}
        >
          <View
            style={[
              styles.box,
              ticked[i]
                ? { backgroundColor: colors.primary, borderColor: colors.primary }
                : { borderColor: colors.textPrimary },
            ]}
          >
            {ticked[i] ? <Check size={14} color={colors.textOnPrimary} strokeWidth={3.2} /> : null}
          </View>
          <Text>{item}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space[4], gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 36 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
