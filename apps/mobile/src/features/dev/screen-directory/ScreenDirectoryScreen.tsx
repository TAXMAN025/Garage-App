import { layout, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import { ScrollView, StyleSheet } from 'react-native';
import { directoryFor } from '../../../app/navigation/directory';
import { selectAppStack } from '../../../app/navigation/selectAppStack';
import { Card, Text } from '../../../components/ui';
import { useTheme } from '../../../theme';
import { useAuthStore } from '../../auth/store';

/** Dev-only: every screen available to the current role, one tap away. */
export function ScreenDirectoryScreen() {
  const navigation = useNavigation();
  const stack = useAuthStore((s) => selectAppStack(s.session));
  const { colors } = useTheme();
  const groups = directoryFor(stack);

  return (
    <ScrollView
      testID="screen-ScreenDirectory"
      style={{ backgroundColor: colors.bgScreen }}
      contentContainerStyle={styles.content}
    >
      {groups.map((group) => (
        <Card key={group.title} style={styles.group}>
          <Text variant="overline" color="secondary">
            {group.title} · {group.entries.length}
          </Text>
          {group.entries.map((e) => (
            <Text
              key={e.name}
              testID={`dir-${e.name}`}
              variant="bodyStrong"
              color="brand"
              accessibilityRole="link"
              style={styles.row}
              onPress={() => {
                navigation.goBack();
                // Directory links span nested navigators by name.
                (navigation.navigate as (to: string, params?: object) => void)(...e.target);
              }}
            >
              {e.title}
            </Text>
          ))}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: layout.cardGap, paddingBottom: space[9] },
  group: { gap: space[1] },
  row: { paddingVertical: space[2] },
});
