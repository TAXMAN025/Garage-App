import { duration, layout, radius, space } from '@garage/ui-tokens';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Dimensions, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shadow, useReducedMotion, useTheme } from '../../theme';
import { Text } from './Text';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Tap on the backdrop closes the sheet (default true). */
  dismissible?: boolean;
  testID?: string;
}

/** Modal sheet, radius 20, 250 ms slide (instant with reduced motion). */
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  dismissible = true,
  testID,
}: BottomSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  // Mount as soon as it should show; unmount only after the close animation.
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reducedMotion ? 0 : duration.sheet,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => anim.stop();
  }, [visible, reducedMotion, progress]);

  const height = Dimensions.get('window').height;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <Modal visible={mounted} transparent statusBarTranslucent onRequestClose={onClose}>
      <Animated.View
        style={[styles.backdrop, { backgroundColor: colors.overlay, opacity: progress }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close"
          onPress={dismissible ? onClose : undefined}
        />
      </Animated.View>
      <Animated.View
        testID={testID}
        style={[
          styles.sheet,
          {
            backgroundColor: colors.bgCard,
            paddingBottom: insets.bottom + space[4],
            transform: [{ translateY }],
          },
          shadow('sheet', colors.shadow),
        ]}
      >
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        {title ? <Text variant="h2">{title}</Text> : null}
        {children}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: StyleSheet.absoluteFill,
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: layout.screenPadding,
    paddingTop: space[2],
    gap: space[4],
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: radius.full },
});
