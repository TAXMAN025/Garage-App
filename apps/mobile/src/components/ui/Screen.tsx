import { layout, space } from '@garage/ui-tokens';
import { HeaderHeightContext } from '@react-navigation/elements';
import { type ReactNode, useContext } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { Backdrop } from './Backdrop';

export interface ScreenProps {
  children: ReactNode;
  /** Sticky bottom area, usually the primary action. */
  footer?: ReactNode;
  /** Soft glow behind the top of the screen (default on). */
  glow?: boolean;
  /** No navigation header above: pad for the status bar. */
  safeTop?: boolean;
  scroll?: boolean;
  contentStyle?: ViewStyle;
  /** Full-screen colour instead of bgScreen (e.g. the lime search screen). */
  background?: string;
  testID?: string;
}

/** Standard screen: themed background, 16 padding, 12 gap, optional sticky footer. */
export function Screen({
  children,
  footer,
  safeTop,
  scroll = true,
  contentStyle,
  testID,
  glow = true,
  background,
}: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // KeyboardAvoidingView measures below the navigation header; offset by its height.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  // Content clips below the status bar; the glow still runs to the very top.
  const top = safeTop ? { paddingTop: space[4] } : null;
  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.content,
        top,
        // Edge-to-edge: without a footer, keep the last item above the system navigation bar.
        !footer && { paddingBottom: styles.content.paddingBottom + insets.bottom },
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, styles.content, top, contentStyle]}>{children}</View>
  );

  return (
    <KeyboardAvoidingView
      testID={testID}
      style={[
        styles.flex,
        { backgroundColor: background ?? colors.bgScreen },
        safeTop && { paddingTop: insets.top },
      ]}
      // Edge-to-edge Android no longer resizes the window for the keyboard, so pad on both.
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      {glow && !background ? <Backdrop /> : null}
      {body}
      {footer ? (
        <View
          style={[
            styles.footer,
            {
              paddingBottom: insets.bottom + space[3],
              backgroundColor: background ?? colors.bgScreen,
            },
          ]}
        >
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: layout.screenPadding, gap: layout.cardGap, paddingBottom: space[8] },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: space[3],
    gap: space[2],
  },
});
