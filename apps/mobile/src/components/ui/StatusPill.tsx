import type { JobStatus } from '@garage/shared-types';
import { jobStatusPill, pillColors, type PillTone, radius, space } from '@garage/ui-tokens';
import { StyleSheet, Text as RNText, View } from 'react-native';
import { textStyle } from '../../theme';

export type StatusPillProps =
  | { status: JobStatus; tone?: never; label?: string; testID?: string }
  | { status?: never; tone: PillTone; label: string; testID?: string };

export function StatusPill(props: StatusPillProps) {
  const mapped = props.status ? jobStatusPill[props.status] : null;
  const tone = props.tone ?? mapped?.tone ?? 'neutral';
  const label = props.label ?? mapped?.label ?? '';
  const c = pillColors[tone];

  return (
    <View testID={props.testID} style={[styles.pill, { backgroundColor: c.bg }]}>
      <RNText style={[textStyle('overline'), { color: c.fg }]}>{label}</RNText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: space[3],
    paddingVertical: space[1],
  },
});
