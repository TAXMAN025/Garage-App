import { JobStatus } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useQueryClient } from '@tanstack/react-query';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Chip, Text } from '../../components/ui';
import { useJobSimulator, useMockSettings } from '../../mocks';
import { useTheme } from '../../theme';

/** Dev menu: move the live mock job to any status, and bend mock responses. */
export function JobStatusJumper() {
  const status = useJobSimulator((s) => s.status);
  const setStatus = useJobSimulator((s) => s.setStatus);
  const { failRequests, emptyLists, autoSimulate, set } = useMockSettings();
  const qc = useQueryClient();
  const { colors } = useTheme();

  const toggle = (patch: Parameters<typeof set>[0]) => {
    set(patch);
    void qc.invalidateQueries();
  };

  return (
    <View style={styles.wrap} testID="dev-job-status">
      <Text variant="overline" color="secondary">
        Live job status
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label="None"
          selected={status === null}
          onPress={() => setStatus(null)}
          testID="dev-status-none"
        />
        {Object.values(JobStatus).map((s) => (
          <Chip
            key={s}
            label={s}
            selected={status === s}
            onPress={() => setStatus(s)}
            testID={`dev-status-${s}`}
          />
        ))}
      </ScrollView>
      <View style={styles.row}>
        <Text style={styles.flex}>Fail all requests</Text>
        <Switch
          testID="dev-fail-requests"
          value={failRequests}
          onValueChange={(v) => toggle({ failRequests: v })}
          trackColor={{ true: colors.danger, false: colors.border }}
        />
      </View>
      <View style={styles.row}>
        <Text style={styles.flex}>Auto-simulate (offers, customer approval)</Text>
        <Switch
          testID="dev-auto-simulate"
          value={autoSimulate}
          onValueChange={(v) => set({ autoSimulate: v })}
          trackColor={{ true: colors.primary, false: colors.border }}
        />
      </View>
      <View style={styles.row}>
        <Text style={styles.flex}>Empty lists</Text>
        <Switch
          testID="dev-empty-lists"
          value={emptyLists}
          onValueChange={(v) => toggle({ emptyLists: v })}
          trackColor={{ true: colors.warning, false: colors.border }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  chips: { gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
