import { formatPaise, type MechanicSubscription } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check, CircleCheck, Info } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type {
  MechanicOnboardingParamList,
  MechanicStackParamList,
} from '../../../../app/navigation/types';
import { Button, QueryState, Screen, Text, useToast } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { authErrorMessage } from '../../../auth/api';
import { useAuthStore } from '../../../auth/store';
import { useLeaveSignup } from '../../onboarding-kyc/LeaveSignup';
import { newPurchaseKey, usePurchaseSubscription, useSubscription } from '../api';

/** Both stacks: onboarding (buy before KYC) and the approved mechanic's (renew). */
type Nav = NativeStackNavigationProp<MechanicOnboardingParamList & MechanicStackParamList>;

const dateLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const BENEFITS = [
  'Job requests from customers near you',
  'Keep everything the customer pays you. No commission.',
  'Paid once a month. Nothing renews by itself.',
];

const useOnboarding = () =>
  useAuthStore((s) => s.session?.role === 'mechanic' && s.session.kycStatus !== 'approved');

/** What the plan does for this mechanic right now, in one line under the price card. */
function startsNote(s: MechanicSubscription, onboarding: boolean): string {
  if (onboarding) return 'Your 30 days start when your profile is approved, not today.';
  if (s.active && s.endsAt) return `Adds 30 days after your plan ends on ${dateLabel(s.endsAt)}.`;
  return 'Your 30 days start today.';
}

function PlanCard({ sub }: { sub: MechanicSubscription }) {
  const { colors } = useTheme();
  return (
    <View testID="plan-card" style={[styles.plan, { backgroundColor: colors.bgInverse }]}>
      <View style={[styles.chip, { backgroundColor: colors.bgInverseRaised }]}>
        <View style={[styles.dot, { backgroundColor: colors.accent }]} />
        <Text variant="label" color="inverse">
          Garage Pro
        </Text>
      </View>
      <View style={styles.priceRow}>
        <Text variant="hero" color="accent" tabular testID="plan-price">
          {formatPaise(sub.plan.price)}
        </Text>
        <Text variant="bodyStrong" color="inverseSecondary">
          / month
        </Text>
      </View>
      <View style={styles.benefits}>
        {BENEFITS.map((b) => (
          <View key={b} style={styles.benefit}>
            <Check size={18} color={colors.accent} />
            <Text color="inverse" style={styles.flex}>
              {b}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Note({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: colors.bgCard }]}>
      <Info size={18} color={colors.textSecondary} />
      <Text color="secondary" style={styles.flex}>
        {children}
      </Text>
    </View>
  );
}

/** Onboarding step 1 has nothing before it: Back offers to leave the sign-up. */
function LeaveSheet() {
  const { sheet } = useLeaveSignup();
  return sheet;
}

/**
 * Buy (before KYC) or renew the ₹799 plan. The server records the payment (mock gateway for now)
 * and returns the new state; this screen only shows it.
 */
export function SubscriptionScreen() {
  const navigation = useNavigation<Nav>();
  const onboarding = useOnboarding();
  const query = useSubscription();
  const purchase = usePurchaseSubscription();
  const toast = useToast();
  // One key per visit: a retry after a timeout can't pay twice.
  const [key, setKey] = useState(newPurchaseKey);
  const sub = query.data;

  const pay = () =>
    purchase.mutate(key, {
      onSuccess: () => navigation.replace('SubscriptionSuccess'),
      onError: (e) => {
        toast.show(authErrorMessage(e, 'Payment did not go through. Try again.'), 'danger');
        setKey(newPurchaseKey());
      },
    });

  const alreadyPaid = sub?.status === 'paid_awaiting_kyc';
  const footer = !sub ? null : alreadyPaid && onboarding ? (
    <Button
      testID="subscription-continue"
      label="Continue to KYC"
      onPress={() => navigation.replace('KycInfo')}
    />
  ) : sub.canPurchase ? (
    <Button
      testID="subscription-pay"
      label={`Pay ${formatPaise(sub.plan.price)}`}
      loading={purchase.isPending}
      onPress={pay}
    />
  ) : null;

  return (
    <Screen testID="screen-Subscription" footer={footer}>
      {onboarding ? <LeaveSheet /> : null}
      <View style={styles.head}>
        {onboarding ? (
          <Text variant="overline" color="secondary">
            Step 1 of 2 · Your plan
          </Text>
        ) : null}
        <Text variant="h1">
          {onboarding
            ? 'Start getting jobs'
            : sub?.active
              ? 'Renew your plan'
              : 'Your plan has ended'}
        </Text>
        <Text color="secondary">
          {onboarding
            ? 'One plan for every mechanic on Garage. Next, add your details for review.'
            : 'Renew to keep going online and getting job requests.'}
        </Text>
      </View>
      <QueryState query={query} skeletonRows={3} testID="subscription">
        {(s) => (
          <>
            <PlanCard sub={s} />
            {alreadyPaid ? (
              <Note>You've paid. Your 30 days start when your profile is approved.</Note>
            ) : s.canPurchase ? (
              <Note>{startsNote(s, onboarding)}</Note>
            ) : s.active && s.endsAt ? (
              <Note>{`Your plan runs until ${dateLabel(s.endsAt)}. You can renew in its last 7 days.`}</Note>
            ) : null}
            {s.paymentMode === 'mock' && s.canPurchase ? (
              <Text variant="caption" color="secondary" align="center" testID="subscription-mock">
                Test mode: no money is charged.
              </Text>
            ) : null}
          </>
        )}
      </QueryState>
    </Screen>
  );
}

/** Shown after the server confirmed the payment. */
export function SubscriptionSuccessScreen() {
  const navigation = useNavigation<Nav>();
  const onboarding = useOnboarding();
  const query = useSubscription();
  const { colors } = useTheme();
  const sub = query.data;

  return (
    <Screen
      testID="screen-SubscriptionSuccess"
      footer={
        onboarding ? (
          <Button
            testID="subscription-next"
            label="Continue to KYC"
            onPress={() => navigation.replace('KycInfo')}
          />
        ) : (
          <Button testID="subscription-done" label="Done" onPress={() => navigation.popToTop()} />
        )
      }
    >
      <View style={styles.hero}>
        <View style={[styles.done, { backgroundColor: colors.accent }]}>
          <CircleCheck size={44} color={colors.onAccent} />
        </View>
        <Text variant="display" align="center">
          Payment successful
        </Text>
        <Text color="secondary" align="center">
          {onboarding
            ? 'Next, add your details and documents. Your 30 days start when your profile is approved.'
            : sub?.endsAt
              ? `You're covered until ${dateLabel(sub.endsAt)}.`
              : 'Your plan is active.'}
        </Text>
      </View>
      {sub ? (
        <View style={[styles.receipt, { backgroundColor: colors.bgInverse }]}>
          <View style={styles.row}>
            <Text color="inverseSecondary">{sub.plan.name}</Text>
            <Text variant="bodyStrong" color="accent" tabular testID="subscription-paid">
              {formatPaise(sub.plan.price)}
            </Text>
          </View>
          <View style={styles.row}>
            <Text color="inverseSecondary">Period</Text>
            <Text variant="bodyStrong" color="inverse">
              {sub.plan.periodDays} days
            </Text>
          </View>
          {sub.paymentMode === 'mock' ? (
            <Text variant="caption" color="inverseSecondary">
              Test mode: no money was charged.
            </Text>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { gap: space[2] },
  plan: { borderRadius: radius.xl, padding: space[5], gap: space[4] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space[1] + 2,
    paddingHorizontal: space[3],
    paddingVertical: space[1] + 2,
    borderRadius: radius.full,
  },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: space[2] },
  benefits: { gap: space[3] },
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
    padding: space[4],
    borderRadius: radius.lg,
  },
  hero: { alignItems: 'center', gap: space[3], paddingVertical: space[5] },
  done: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receipt: { borderRadius: radius.lg, padding: space[5], gap: space[3] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
