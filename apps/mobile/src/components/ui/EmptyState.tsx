import { colors as palette, space } from '@garage/ui-tokens';
import { Inbox, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';
import { Button } from './Button';
import { Text } from './Text';

export interface EmptyStateProps {
  title: string;
  body?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
}

const ILLUSTRATION = 120;

/** 120 illustration in blue tones, h3 + body, at most one primary action. */
export function EmptyState({
  title,
  body,
  icon: Icon = Inbox,
  actionLabel,
  onAction,
  testID,
}: EmptyStateProps) {
  const { colors, scheme } = useTheme();
  const outer = scheme === 'dark' ? palette.blue[800] : palette.blue[100];
  const inner = scheme === 'dark' ? palette.blue[700] : palette.blue[200];

  return (
    <View testID={testID} style={styles.wrapper}>
      <View style={[styles.outer, { backgroundColor: outer }]}>
        <View style={[styles.inner, { backgroundColor: inner }]}>
          <Icon size={40} color={colors.primary} />
        </View>
      </View>
      <View style={styles.copy}>
        <Text variant="h3" align="center">
          {title}
        </Text>
        {body ? (
          <Text color="secondary" align="center">
            {body}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} block={false} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: space[4], paddingVertical: space[7] },
  outer: {
    width: ILLUSTRATION,
    height: ILLUSTRATION,
    borderRadius: ILLUSTRATION / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { gap: space[1], maxWidth: 300 },
  action: { alignSelf: 'center' },
});
