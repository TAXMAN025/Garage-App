import { layout, space } from '@garage/ui-tokens';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Text } from '../../components/ui';
import { useTheme } from '../../theme';
import { DataPreview, type DataKey } from './DataPreview';

export interface StubLink {
  label: string;
  to: string;
  params?: Record<string, string>;
  variant?: 'primary' | 'secondary';
}

export interface StubSpec {
  title: string;
  /** What the real screen will do (UI.2 / UI.3). */
  description: string;
  data?: DataKey;
  links?: StubLink[];
  /** No navigation header above this screen: pad for the status bar. */
  safeTop?: boolean;
}

/**
 * UI.1 placeholder: title, purpose, live mock data and links to the next screens.
 * UI.2/UI.3 replace each stub with the real screen, keeping the route name.
 */
export function makeStubScreen(name: string, spec: StubSpec, extra?: () => ReactNode) {
  function Stub() {
    const navigation = useNavigation();
    const route = useRoute();
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const params = (route.params ?? {}) as Record<string, string | undefined>;

    return (
      <ScrollView
        testID={`screen-${name}`}
        style={{ backgroundColor: colors.bgScreen }}
        contentContainerStyle={[
          styles.content,
          spec.safeTop && { paddingTop: insets.top + space[4] },
        ]}
      >
        <Card style={styles.header}>
          <Text variant="h1">{spec.title}</Text>
          <Text color="secondary">{spec.description}</Text>
          <Text variant="caption" color="secondary">
            Route: {name}
          </Text>
        </Card>
        {spec.data ? <DataPreview dataKey={spec.data} jobId={params.jobId} /> : null}
        {spec.links?.map((link, i, all) => (
          <Button
            key={`${link.to}-${link.label}`}
            testID={
              // Unique even when two links go to the same route (phone vs email login).
              all.findIndex((l) => l.to === link.to) === i
                ? `link-${name}-${link.to}`
                : `link-${name}-${link.to}-${i}`
            }
            label={link.label}
            variant={link.variant ?? 'secondary'}
            onPress={() =>
              // Stubs link by name across nested navigators; the real screens use typed navigation.
              (navigation.navigate as (to: string, params?: object) => void)(link.to, {
                ...params,
                ...link.params,
              })
            }
          />
        ))}
        {extra?.()}
      </ScrollView>
    );
  }
  Stub.displayName = `Stub(${name})`;
  return Stub;
}

const styles = StyleSheet.create({
  content: { padding: layout.screenPadding, gap: layout.cardGap, paddingBottom: space[9] },
  header: { gap: space[2] },
});
