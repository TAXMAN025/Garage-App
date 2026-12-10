import { formatPaise } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { Gift, Share2 } from 'lucide-react-native';
import { Share, StyleSheet, View } from 'react-native';
import { Button, Card, QueryState, Screen, Text, useToast } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { formatDate } from '../../history/format';
import { useOffers } from '../api';

const REFERRAL_CODE = 'RIYA250';

export function OffersScreen() {
  const offers = useOffers();
  const toast = useToast();
  const { colors } = useTheme();

  return (
    <Screen testID="screen-CustomerOffers" safeTop>
      <Text variant="h1">Offers</Text>
      <Card variant="tint" style={[styles.card, { backgroundColor: colors.accentBg }]}>
        <Text variant="h3">Refer a friend, both get ₹50</Text>
        <Text color="secondary">Your code</Text>
        <Text variant="h2" tabular>
          {REFERRAL_CODE}
        </Text>
        <Button
          label="Share code"
          icon={Share2}
          variant="secondary"
          onPress={() =>
            void Share.share({
              message: `Stuck on the road in Surat? Use my code ${REFERRAL_CODE} on Garage and get ₹50 off.`,
            })
          }
        />
      </Card>
      <QueryState
        query={offers}
        testID="offers"
        empty={{ icon: Gift, title: 'No offers right now', body: 'Check back soon.' }}
      >
        {(list) =>
          list.map((o) => (
            <Card key={o.id} style={styles.card} testID={`offer-${o.code}`}>
              <Text variant="h3">{o.title}</Text>
              <Text color="secondary">{o.description}</Text>
              <View style={styles.row}>
                <View style={[styles.code, { borderColor: colors.primary }]}>
                  <Text variant="label" color="brand">
                    {o.code}
                  </Text>
                </View>
                <Text variant="caption" color="secondary">
                  Valid till {formatDate(o.validUntil)}
                  {o.minOrder ? ` · min ${formatPaise(o.minOrder)}` : ''}
                </Text>
              </View>
              <Button
                label="Use at checkout"
                variant="ghost"
                block={false}
                onPress={() => toast.show(`Enter ${o.code} when you confirm a booking`)}
              />
            </Card>
          ))
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' },
  code: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.sm,
    paddingHorizontal: space[3],
    paddingVertical: space[1],
  },
});
