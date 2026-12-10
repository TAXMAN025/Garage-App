import { colors as palette, radius, space } from '@garage/ui-tokens';
import { Star } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Card, QueryState, Screen, Text } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { timeAgo } from '../../../customer/history/format';
import { useMechanicReviews } from '../../../shared/reviews/api';
import { useMechanicProfile } from '../../profile/api';

export function RatingsScreen() {
  const profile = useMechanicProfile();
  const reviews = useMechanicReviews();
  const { colors } = useTheme();
  const counts = [5, 4, 3, 2, 1].map((n) => ({
    n,
    c: reviews.data?.filter((r) => r.rating === n).length ?? 0,
  }));
  const total = Math.max(1, reviews.data?.length ?? 1);

  return (
    <Screen testID="screen-Ratings">
      {profile.data ? (
        <Card style={styles.summary}>
          <Text variant="display" tabular>
            {profile.data.ratingAvg.toFixed(1)}
          </Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={20}
                color={palette.sun[500]}
                fill={n <= Math.round(profile.data.ratingAvg) ? palette.sun[500] : 'transparent'}
              />
            ))}
          </View>
          <Text color="secondary">{profile.data.ratingCount} ratings</Text>
          <View style={styles.dist}>
            {counts.map(({ n, c }) => (
              <View key={n} style={styles.distRow}>
                <Text variant="caption" style={styles.distLabel}>
                  {n}
                </Text>
                <View style={[styles.track, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${(c / total) * 100}%`, backgroundColor: palette.sun[500] },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
      <QueryState query={reviews} testID="reviews" empty={{ icon: Star, title: 'No reviews yet' }}>
        {(list) =>
          list.map((r) => (
            <Card key={r.id} style={styles.review}>
              <View style={styles.reviewHead}>
                <Text variant="bodyStrong">{r.reviewerName}</Text>
                <Text variant="caption" color="secondary">
                  {'★'.repeat(r.rating)} · {timeAgo(r.createdAt)}
                </Text>
              </View>
              {r.comment ? <Text>{r.comment}</Text> : null}
              {r.tags.length ? (
                <Text variant="caption" color="secondary">
                  {r.tags.join(' · ')}
                </Text>
              ) : null}
            </Card>
          ))
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { alignItems: 'center', gap: space[1] },
  stars: { flexDirection: 'row', gap: 2 },
  dist: { alignSelf: 'stretch', gap: space[1], marginTop: space[2] },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  distLabel: { width: 12 },
  track: { flex: 1, height: 6, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.full },
  review: { gap: space[1] },
  reviewHead: { flexDirection: 'row', justifyContent: 'space-between' },
});
