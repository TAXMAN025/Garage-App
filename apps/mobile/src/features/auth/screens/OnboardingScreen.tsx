import { layout, radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { IndianRupee, type LucideIcon, MapPinned, Zap } from 'lucide-react-native';
import { type ComponentRef, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AuthStackParamList } from '../../../app/navigation/types';
import { Button, Text } from '../../../components/ui';
import { useTheme } from '../../../theme';

const slides: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Zap,
    title: 'Help in minutes',
    body: 'Puncture, dead battery, no fuel or a breakdown. Book a nearby mechanic in a few taps.',
  },
  {
    icon: IndianRupee,
    title: 'Know the price first',
    body: 'See the estimate before you book. Any change needs your approval before work starts.',
  },
  {
    icon: MapPinned,
    title: 'Track your mechanic',
    body: 'Watch them arrive live on the map, call or chat, and share a start code when they reach you.',
  },
];

export function OnboardingScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const last = index === slides.length - 1;

  const next = () => {
    if (last) return navigation.replace('RolePicker');
    scroller.current?.scrollTo({ x: width * (index + 1), animated: true });
    setIndex(index + 1);
  };

  return (
    <View
      testID="screen-Onboarding"
      style={[styles.flex, { backgroundColor: colors.bgScreen, paddingTop: insets.top }]}
    >
      <View style={styles.skip}>
        <Button
          testID="onboarding-skip"
          label="Skip"
          variant="ghost"
          block={false}
          style={styles.skipButton}
          onPress={() => navigation.replace('RolePicker')}
        />
      </View>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {slides.map((s) => (
          <View key={s.title} style={[styles.slide, { width }]}>
            <View style={[styles.art, { backgroundColor: colors.bgTint }]}>
              <View style={[styles.artInner, { backgroundColor: colors.selected }]}>
                <s.icon size={56} color={colors.primary} />
              </View>
            </View>
            <Text variant="h1" align="center">
              {s.title}
            </Text>
            <Text color="secondary" align="center">
              {s.body}
            </Text>
          </View>
        ))}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space[4] }]}>
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View
              key={s.title}
              style={[
                styles.dot,
                { backgroundColor: i === index ? colors.primary : colors.border },
                i === index && styles.dotActive,
              ]}
            />
          ))}
        </View>
        <Button testID="onboarding-next" label={last ? 'Get started' : 'Next'} onPress={next} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  skip: { paddingHorizontal: space[2] },
  skipButton: { alignSelf: 'flex-end' },
  slide: { paddingHorizontal: space[7], justifyContent: 'center', gap: space[4] },
  art: {
    width: 200,
    height: 200,
    borderRadius: 100,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space[4],
  },
  artInner: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { paddingHorizontal: layout.screenPadding, gap: space[5] },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space[2] },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  dotActive: { width: 24 },
});
