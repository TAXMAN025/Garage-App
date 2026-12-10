import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../../theme';

/**
 * Soft glow behind a screen's top: a tint that fades into the background, with a warm
 * sunny haze on the right. Purely decorative, so it ignores touches and screen readers.
 */
export function Backdrop({ height = 380 }: { height?: number }) {
  const { colors } = useTheme();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.wrap, { height }]}
    >
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.bgGlow} stopOpacity="1" />
            <Stop offset="1" stopColor={colors.bgScreen} stopOpacity="1" />
          </LinearGradient>
          <RadialGradient id="sun" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
            <Stop offset="0" stopColor={colors.accentBg} stopOpacity="0.9" />
            <Stop offset="1" stopColor={colors.accentBg} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#fade)" />
        <Ellipse cx="88%" cy="14%" rx="55%" ry="30%" fill="url(#sun)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0 },
});
