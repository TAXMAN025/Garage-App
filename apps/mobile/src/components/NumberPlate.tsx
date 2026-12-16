import { colors as palette, radius, space } from '@garage/ui-tokens';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { formatPlate } from '../features/customer/vehicles/labels';
import { useTheme } from '../theme';
import { Text } from './ui';

type Size = 'sm' | 'md' | 'lg';

const sizes: Record<
  Size,
  { font: number; strip: number; padV: number; padH: number; border: number }
> = {
  sm: { font: 12, strip: 8, padV: 3, padH: 6, border: 2 },
  md: { font: 16, strip: 9, padV: 6, padH: 10, border: 2 },
  lg: { font: 40, strip: 11, padV: 8, padH: 18, border: 3 },
};

/**
 * Indian number plate: white plate, black rim, blue IND strip. Used for the customer's vehicle,
 * the mechanic's bike and, at `lg`, the start code. `text` is shown as is; set `plate` to format
 * a registration number (GJ05AB1234 → GJ 05 AB 1234).
 */
export function NumberPlate({
  text,
  plate,
  size = 'md',
  spacing,
  style,
  testID,
}: {
  text?: string;
  plate?: string;
  size?: Size;
  /** Extra letter spacing, e.g. for the start code. */
  spacing?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors } = useTheme();
  const s = sizes[size];
  const label = plate ? formatPlate(plate) : (text ?? '');
  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={plate ? `Number plate ${label}` : label}
      style={[
        styles.plate,
        { borderWidth: s.border, borderRadius: size === 'lg' ? radius.sm + 2 : 7 },
        style,
      ]}
    >
      <View
        style={[styles.strip, { backgroundColor: colors.plate, paddingHorizontal: s.strip / 2 }]}
      >
        <Text variant="label" style={[styles.ind, { fontSize: s.strip, lineHeight: s.strip + 2 }]}>
          IND
        </Text>
      </View>
      <Text
        variant="plate"
        tabular
        numberOfLines={1}
        style={[
          styles.text,
          {
            fontSize: s.font,
            lineHeight: s.font + 4,
            paddingVertical: s.padV,
            paddingHorizontal: s.padH,
            letterSpacing: spacing ?? (size === 'lg' ? 10 : 1.2),
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    flexDirection: 'row',
    alignItems: 'stretch',
    alignSelf: 'flex-start',
    overflow: 'hidden',
    backgroundColor: palette.white,
    borderColor: palette.ink[950],
  },
  strip: { justifyContent: 'center' },
  ind: { color: palette.white, letterSpacing: 0.5 },
  text: { color: palette.ink[950], marginRight: -space[1] / 2 },
});
