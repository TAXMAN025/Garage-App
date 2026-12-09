import { layout, space } from '@garage/ui-tokens';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';
import { Card, Text } from './ui';

interface Props {
  title: string;
  subtitle?: string;
  testID?: string;
  /** Pad for the status bar on screens without a navigation header. */
  safeTop?: boolean;
  children?: ReactNode;
}

/** Temporary scaffold screen until the real screens arrive in UI.2/UI.3. */
export function PlaceholderScreen({ title, subtitle, testID, safeTop, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      testID={testID}
      style={{ backgroundColor: colors.bgScreen }}
      contentContainerStyle={[styles.content, safeTop && { paddingTop: insets.top + space[4] }]}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Card style={styles.card}>
        <Text variant="h1">{title}</Text>
        {subtitle ? <Text color="secondary">{subtitle}</Text> : null}
      </Card>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: layout.cardGap },
  card: { gap: space[2] },
});
