import type { AppNotification } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, QueryState, Screen, Text } from '../../../../components/ui';
import { queryKeys } from '../../../../services/queryKeys';
import { useTheme } from '../../../../theme';
import { useAuthStore } from '../../../auth/store';
import { timeAgo } from '../../../customer/history/format';
import { useNotifications } from '../api';

/** Shared by both roles; the role picks the feed. */
export function NotificationsScreen() {
  const role = useAuthStore((s) => s.session?.role ?? 'customer');
  const list = useNotifications(role);
  const qc = useQueryClient();
  const { colors } = useTheme();
  const unread = list.data?.filter((n) => !n.readAt).length ?? 0;

  const markAll = () =>
    qc.setQueryData<AppNotification[]>(queryKeys.notifications(role), (items = []) =>
      items.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })),
    );

  return (
    <Screen testID="screen-Notifications">
      {unread ? (
        <Button label={`Mark ${unread} as read`} variant="ghost" block={false} onPress={markAll} />
      ) : null}
      <QueryState
        query={list}
        testID="notifications"
        empty={{
          icon: Bell,
          title: 'No notifications',
          body: 'Job updates and offers will appear here.',
        }}
      >
        {(items) =>
          items.map((n) => (
            <Pressable
              key={n.id}
              testID={`notification-${n.id}`}
              accessibilityRole="button"
              style={[styles.item, { backgroundColor: n.readAt ? colors.bgCard : colors.bgTint }]}
            >
              {!n.readAt ? (
                <View style={[styles.dot, { backgroundColor: colors.primary }]} />
              ) : null}
              <View style={styles.flex}>
                <Text variant="bodyStrong">{n.title}</Text>
                <Text color="secondary">{n.body}</Text>
                <Text variant="caption" color="secondary">
                  {timeAgo(n.createdAt)}
                </Text>
              </View>
            </Pressable>
          ))
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  item: { flexDirection: 'row', gap: space[3], padding: space[4], borderRadius: radius.md },
  dot: { width: 8, height: 8, borderRadius: radius.full, marginTop: 8 },
});
