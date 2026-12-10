import { colors as palette, layout, space } from '@garage/ui-tokens';
import { CommonActions, useNavigation } from '@react-navigation/native';
import { Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Button, Chip, Input, Screen, Text, useToast } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useActiveJob } from '../../jobs/api';
import { type RatingInput, useRateMechanic } from '../api';

const GOOD_TAGS = ['On time', 'Polite', 'Fair price', 'Explained clearly', 'Clean work'];
const BAD_TAGS = ['Late', 'Overcharged', 'Rude', 'Problem not fixed', 'Unsafe'];

export function RateMechanicScreen() {
  const navigation = useNavigation();
  const { data: job } = useActiveJob();
  const rate = useRateMechanic(job?.id ?? '');
  const toast = useToast();
  const { colors } = useTheme();
  const [stars, setStars] = useState<RatingInput['rating'] | 0>(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const name = job?.mechanic?.name ?? 'your mechanic';
  const tagSet = stars >= 4 || stars === 0 ? GOOD_TAGS : BAD_TAGS;

  const submit = () => {
    if (!stars) return;
    rate.mutate(
      { rating: stars, tags, comment },
      {
        onSuccess: () => {
          toast.show('Thanks for rating!', 'success');
          navigation.dispatch(
            CommonActions.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] }),
          );
        },
      },
    );
  };

  return (
    <Screen
      testID="screen-RateMechanic"
      footer={
        <Button
          testID="rate-submit"
          label="Submit"
          disabled={!stars}
          loading={rate.isPending}
          onPress={submit}
        />
      }
    >
      <View style={styles.head}>
        <Avatar name={name} />
        <Text variant="h2" align="center">
          How was {name}?
        </Text>
      </View>
      <View
        style={styles.stars}
        accessibilityRole="adjustable"
        accessibilityLabel={`${stars} of 5 stars`}
      >
        {([1, 2, 3, 4, 5] as const).map((n) => (
          <Pressable
            key={n}
            testID={`star-${n}`}
            accessibilityRole="button"
            accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}
            onPress={() => {
              setStars(n);
              setTags([]);
            }}
            style={styles.star}
          >
            <Star
              size={40}
              color={n <= stars ? palette.sun[500] : colors.border}
              fill={n <= stars ? palette.sun[500] : 'transparent'}
            />
          </Pressable>
        ))}
      </View>
      {stars ? (
        <View style={styles.tags}>
          {tagSet.map((t) => (
            <Chip
              key={t}
              label={t}
              selected={tags.includes(t)}
              onPress={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}
            />
          ))}
        </View>
      ) : null}
      <Input
        label="Anything else? (optional)"
        value={comment}
        onChangeText={setComment}
        multiline
        maxLength={300}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: space[3], paddingTop: space[4] },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: space[1] },
  star: {
    width: layout.minTouchTarget + 8,
    height: layout.minTouchTarget + 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], justifyContent: 'center' },
});
