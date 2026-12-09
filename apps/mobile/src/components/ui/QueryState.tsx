import { space } from '@garage/ui-tokens';
import type { UseQueryResult } from '@tanstack/react-query';
import { CloudOff, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';

export interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
  /** Shown when the data is an empty array (or null). */
  empty?: {
    title: string;
    body?: string;
    icon?: LucideIcon;
    actionLabel?: string;
    onAction?: () => void;
  };
  /** Number of skeleton rows while loading. */
  skeletonRows?: number;
  testID?: string;
}

/** Loading (skeleton) → error (retry) → empty → content. Every list uses this. */
export function QueryState<T>({
  query,
  children,
  empty,
  skeletonRows = 3,
  testID = 'query',
}: QueryStateProps<T>) {
  if (query.isPending) {
    return (
      <View testID={`${testID}-loading`} style={styles.stack}>
        {Array.from({ length: skeletonRows }, (_, i) => (
          <Card key={i} style={styles.row}>
            <Skeleton width={40} height={40} radius={20} />
            <View style={styles.lines}>
              <Skeleton width="70%" />
              <Skeleton width="45%" height={12} />
            </View>
          </Card>
        ))}
      </View>
    );
  }
  if (query.isError) {
    return (
      <EmptyState
        testID={`${testID}-error`}
        icon={CloudOff}
        title="Couldn't load this"
        body={query.error.message}
        actionLabel="Try again"
        onAction={() => void query.refetch()}
      />
    );
  }
  const data = query.data;
  const isEmpty = data === null || (Array.isArray(data) && data.length === 0);
  if (isEmpty && empty) {
    return <EmptyState testID={`${testID}-empty`} {...empty} />;
  }
  return <>{children(data)}</>;
}

const styles = StyleSheet.create({
  stack: { gap: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  lines: { flex: 1, gap: space[2] },
});
