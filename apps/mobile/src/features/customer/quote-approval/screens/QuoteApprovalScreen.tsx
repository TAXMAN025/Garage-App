import { formatPaise, type Paise, type Quote, type QuoteItemType } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import {
  CircleDot,
  Fuel,
  type LucideIcon,
  MapPin,
  Package,
  Plus,
  Truck,
  Wrench,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Vibration, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { NumberPlate } from '../../../../components/NumberPlate';
import { RollingNumber } from '../../../../components/RollingNumber';
import { SlideToConfirm } from '../../../../components/SlideToConfirm';
import { Button, Chip, QueryState, Screen, Text, useToast } from '../../../../components/ui';
import { useReducedMotion, useTheme } from '../../../../theme';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { useQuote, useRespondToQuote } from '../api';

const REJECT_REASONS = ['Too expensive', "I'll get it fixed elsewhere", 'Need to think about it'];

const itemIcon: Record<QuoteItemType, LucideIcon> = {
  visit_fee: MapPin,
  labour: Wrench,
  part: Package,
  surcharge: Plus,
  towing_km: Truck,
  fuel: Fuel,
};

type Group = 'visit' | 'labour' | 'parts' | 'other';
const groupOf = (t: QuoteItemType): Group =>
  t === 'visit_fee' ? 'visit' : t === 'labour' ? 'labour' : t === 'part' ? 'parts' : 'other';
const GROUP_LABEL: Record<Group, string> = {
  visit: 'Visit',
  labour: 'Labour',
  parts: 'Parts',
  other: 'Other',
};

/** Visit / labour / parts / other as one stacked bar that grows in when the card opens. */
function PriceBar({ quote }: { quote: Quote }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [grow] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (!reduced)
      Animated.timing(grow, {
        toValue: 1,
        duration: 700,
        delay: 250,
        useNativeDriver: false,
      }).start();
  }, [reduced, grow]);
  const sums = new Map<Group, number>();
  for (const i of quote.items)
    sums.set(groupOf(i.itemType), (sums.get(groupOf(i.itemType)) ?? 0) + i.amount);
  const total = [...sums.values()].reduce((a, b) => a + b, 0) || 1;
  const fill: Record<Group, string> = {
    visit: colors.textInverse,
    labour: colors.textSecondary,
    parts: colors.accent,
    other: colors.warning,
  };
  const groups = (['visit', 'labour', 'parts', 'other'] as Group[]).filter((g) => sums.get(g));
  return (
    <View style={[styles.bar, { backgroundColor: colors.bgInverse }]}>
      <View style={styles.barTrack}>
        {groups.map((g) => (
          <Animated.View
            key={g}
            style={{
              backgroundColor: fill[g],
              width: grow.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', `${((sums.get(g) ?? 0) / total) * 100}%`],
              }),
            }}
          />
        ))}
      </View>
      <View style={styles.legend}>
        {groups.map((g) => (
          <View key={g} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: fill[g] }]} />
            <Text variant="caption" color="inverse">
              {GROUP_LABEL[g]} {formatPaise(sums.get(g) as Paise)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Lime APPROVED stamp that thuds onto the job card. */
function Stamp() {
  const { colors } = useTheme();
  const [s] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(s, { toValue: 1, useNativeDriver: true, friction: 5, tension: 120 }).start();
  }, [s]);
  return (
    <Animated.View
      testID="quote-stamp"
      pointerEvents="none"
      style={[
        styles.stamp,
        {
          backgroundColor: colors.accent,
          borderColor: colors.onAccent,
          opacity: s,
          transform: [
            { rotate: '-14deg' },
            { scale: s.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) },
          ],
        },
      ]}
    >
      <Text variant="display" color="onAccent" style={styles.stampText}>
        APPROVED
      </Text>
    </Animated.View>
  );
}

export function QuoteApprovalScreen() {
  const { data: job } = useFollowJobStatus();
  const { colors } = useTheme();
  const jobId = job?.id ?? 'job-live';
  const quote = useQuote(jobId);
  const respond = useRespondToQuote(jobId);
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [stamped, setStamped] = useState(false);
  const [shake] = useState(() => new Animated.Value(0));
  const q = quote.data ?? null;

  // The total rolls from the top of the estimate to the quoted total.
  const [rolled, setRolled] = useState(false);
  const hasQuote = !!q;
  useEffect(() => {
    if (!hasQuote) return;
    const t = setTimeout(() => setRolled(true), 500);
    return () => clearTimeout(t);
  }, [hasQuote]);
  const shownTotal: Paise | null = q ? (rolled ? q.total : (job?.estimateMax ?? q.total)) : null;

  const approve = () => {
    if (!q) return;
    setStamped(true);
    Vibration.vibrate([0, 30, 60, 50]);
    Animated.sequence(
      [-6, 6, -3, 0].map((v) =>
        Animated.timing(shake, { toValue: v, duration: 45, useNativeDriver: true }),
      ),
    ).start();
    respond.mutate(
      { decision: 'approve', quoteId: q.id },
      {
        onSuccess: () => toast.show('Approved. Work is starting.', 'success'),
        onError: (e) => {
          setStamped(false);
          toast.show(e.message, 'warning');
        },
      },
    );
  };

  const overEstimate = q && job ? q.total - job.estimateMax : 0;

  return (
    <Screen
      testID="screen-QuoteApproval"
      background={colors.bgCard}
      footer={
        rejecting ? (
          <>
            <Button
              testID="quote-reject-confirm"
              label="Reject quote"
              variant="danger"
              disabled={!reason}
              loading={respond.isPending}
              onPress={() =>
                respond.mutate(
                  { decision: 'reject', reason: reason ?? undefined, quoteId: q?.id },
                  {
                    onSuccess: () =>
                      toast.show(
                        'Quote rejected. The mechanic will update it or you pay the visit fee only.',
                      ),
                  },
                )
              }
            />
            <Button label="Back" variant="ghost" onPress={() => setRejecting(false)} />
          </>
        ) : q ? (
          <>
            <SlideToConfirm
              testID="quote-approve"
              label={`Slide to approve ${formatPaise(q.total)}`}
              doneLabel="Approved · work starts"
              loading={respond.isPending}
              onConfirm={approve}
            />
            <Button
              testID="quote-reject"
              label="Reject"
              variant="ghost"
              onPress={() => setRejecting(true)}
            />
            <Text variant="caption" color="secondary" align="center">
              You pay after the job · nothing is charged until it's done
            </Text>
          </>
        ) : null
      }
    >
      <QueryState query={quote} skeletonRows={3} testID="quote">
        {(qq) =>
          !qq ? (
            <Text color="secondary">The mechanic hasn't sent a quote yet.</Text>
          ) : (
            <>
              <View>
                <Text variant="overline" color="secondary">
                  {qq.version > 1 ? `Revised quote · v${qq.version}` : 'Quote'}
                </Text>
                <Text variant="h1">Check & approve</Text>
              </View>

              <Animated.View style={{ transform: [{ translateX: shake }] }}>
                <View style={[styles.ticketTop, { backgroundColor: colors.bgScreen }]}>
                  <View style={styles.rowBetween}>
                    <Text variant="label" style={styles.code} numberOfLines={1}>
                      JOB CARD · {job?.code ?? ''}
                    </Text>
                    {job ? <NumberPlate plate={job.vehicle.plateNumber} size="sm" /> : null}
                  </View>
                  <Text variant="h2">
                    {job ? `${job.service.name} · ${job.vehicle.brand} ${job.vehicle.model}` : ''}
                  </Text>
                  {job?.mechanic ? (
                    <Text variant="caption" color="secondary">
                      Mechanic {job.mechanic.name}
                    </Text>
                  ) : null}
                </View>

                <View style={[styles.perf, { backgroundColor: colors.bgScreen }]}>
                  <View style={[styles.dash, { borderColor: colors.border }]} />
                  <View style={[styles.notch, styles.notchL, { backgroundColor: colors.bgCard }]} />
                  <View style={[styles.notch, styles.notchR, { backgroundColor: colors.bgCard }]} />
                </View>

                <View style={[styles.ticketBody, { backgroundColor: colors.bgScreen }]}>
                  {qq.diagnosisNotes ? (
                    <View style={[styles.notes, { backgroundColor: colors.bgTint }]}>
                      <Text variant="label">Mechanic's diagnosis</Text>
                      <Text>{qq.diagnosisNotes}</Text>
                    </View>
                  ) : null}
                  {qq.items.map((i) => {
                    const Icon = itemIcon[i.itemType] ?? CircleDot;
                    return (
                      <View key={i.id} style={styles.item} testID={`quote-item-${i.itemType}`}>
                        <View style={[styles.itemIcon, { backgroundColor: colors.bgInverse }]}>
                          <Icon size={18} color={colors.accent} />
                        </View>
                        <Text style={styles.flex}>
                          {i.quantity > 1 ? `${i.description} × ${i.quantity}` : i.description}
                        </Text>
                        <Text variant="bodyStrong" tabular>
                          {formatPaise(i.amount)}
                        </Text>
                      </View>
                    );
                  })}
                  {qq.discountTotal ? (
                    <View style={styles.item}>
                      <Text style={styles.flex}>Discount</Text>
                      <Text variant="bodyStrong" color="success" tabular>
                        − {formatPaise(qq.discountTotal)}
                      </Text>
                    </View>
                  ) : null}
                  {qq.taxTotal ? (
                    <View style={styles.item}>
                      <Text style={styles.flex}>GST</Text>
                      <Text variant="bodyStrong" tabular>
                        {formatPaise(qq.taxTotal)}
                      </Text>
                    </View>
                  ) : null}

                  <PriceBar quote={qq} />

                  <View style={styles.rowBetween}>
                    <View style={styles.totalLeft}>
                      <Text variant="caption" color="secondary">
                        Total to pay
                      </Text>
                      {job ? (
                        <View style={[styles.diff, { backgroundColor: colors.bgCard }]}>
                          <Text variant="label">
                            {overEstimate > 0
                              ? `+${formatPaise(overEstimate as Paise)} over estimate`
                              : 'Within your estimate'}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <RollingNumber
                      testID="quote-total"
                      value={formatPaise(shownTotal ?? qq.total)}
                      height={44}
                      variant="display"
                      style={styles.total}
                    />
                  </View>
                </View>
                <Svg width="100%" height={14} viewBox="0 0 350 14" preserveAspectRatio="none">
                  <Path
                    d={`M0 0H350V2${Array.from({ length: 17 }, (_, k) => `L${340 - k * 20} 12L${330 - k * 20} 2`).join('')}L0 12Z`}
                    fill={colors.bgScreen}
                  />
                </Svg>
                {stamped ? <Stamp /> : null}
              </Animated.View>

              {job ? (
                <Text variant="caption" color="secondary">
                  Your estimate was {formatPaise(job.estimateMin)} – {formatPaise(job.estimateMax)}.
                  Nothing starts until you approve.
                </Text>
              ) : null}
              {rejecting ? (
                <View style={styles.reasons}>
                  {REJECT_REASONS.map((r) => (
                    <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
                  ))}
                </View>
              ) : null}
            </>
          )
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  ticketTop: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: space[5],
    paddingBottom: space[2],
    gap: space[2],
  },
  code: { letterSpacing: 1, flexShrink: 1 },
  perf: { height: 26, justifyContent: 'center' },
  dash: { marginHorizontal: space[5], borderTopWidth: 2, borderStyle: 'dashed' },
  notch: { position: 'absolute', top: 0, width: 26, height: 26, borderRadius: 13 },
  notchL: { left: -13 },
  notchR: { right: -13 },
  ticketBody: { paddingHorizontal: space[5], paddingBottom: space[4], gap: space[3] },
  notes: { borderRadius: radius.md, padding: space[3], gap: space[1] },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 40 },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { borderRadius: radius.md, padding: space[3], gap: space[2], marginTop: space[1] },
  barTrack: { flexDirection: 'row', height: 14, borderRadius: 6, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[3], rowGap: space[1] },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space[1] + 2 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  totalLeft: { gap: space[1], flexShrink: 1 },
  diff: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: space[2],
    paddingVertical: 2,
  },
  total: { fontSize: 40, letterSpacing: -1.4 },
  stamp: {
    position: 'absolute',
    right: space[4],
    top: 120,
    paddingHorizontal: space[4],
    paddingVertical: space[2],
    borderWidth: 4,
    borderRadius: radius.sm + 2,
  },
  stampText: { letterSpacing: 3 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
