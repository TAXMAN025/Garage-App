import { formatPaise, formatPaiseRange, type JobStatus } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import type { UseQueryResult } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { Card, Skeleton, StatusPill, Text } from '../../components/ui';
import { useAddresses } from '../../features/customer/addresses/api';
import { useEstimate } from '../../features/customer/booking/api';
import { useServices } from '../../features/customer/catalogue/api';
import { useActiveJob, useJob, useJobHistory } from '../../features/customer/jobs/api';
import { useOffers } from '../../features/customer/offers/api';
import { useInvoice } from '../../features/customer/payment/api';
import { useQuote } from '../../features/customer/quote-approval/api';
import { useVehicles } from '../../features/customer/vehicles/api';
import { useEarnings, useLedger, usePayouts } from '../../features/mechanic/earnings/api';
import { useIncomingOffer } from '../../features/mechanic/job-requests/api';
import { useCatalogueOptions, useMechanicProfile } from '../../features/mechanic/profile/api';
import { useNotifications } from '../../features/shared/notifications/api';
import { useMechanicReviews } from '../../features/shared/reviews/api';

export type DataKey =
  | 'services'
  | 'vehicles'
  | 'addresses'
  | 'estimate'
  | 'activeJob'
  | 'job'
  | 'customerHistory'
  | 'mechanicHistory'
  | 'quote'
  | 'invoice'
  | 'customerNotifications'
  | 'mechanicNotifications'
  | 'offers'
  | 'mechanicProfile'
  | 'incomingOffer'
  | 'earningsDay'
  | 'earningsWeek'
  | 'ledger'
  | 'payouts'
  | 'reviews'
  | 'catalogueOptions';

interface Summary {
  lines: string[];
  status?: JobStatus;
}

/** Loading → error → summary, the same three states every real screen will have. */
function Preview<T>({
  query,
  summarize,
}: {
  query: UseQueryResult<T>;
  summarize: (d: T) => Summary;
}) {
  if (query.isPending) {
    return (
      <Card testID="data-loading" style={styles.card}>
        <Skeleton width="60%" />
        <Skeleton width="40%" height={12} />
      </Card>
    );
  }
  if (query.isError) {
    return (
      <Card testID="data-error" style={styles.card}>
        <Text color="danger">{query.error.message}</Text>
      </Card>
    );
  }
  const s = summarize(query.data);
  return (
    <Card variant="tint" testID="data-ready" style={styles.card}>
      <Text variant="overline" color="secondary">
        Mock data
      </Text>
      {s.status ? <StatusPill status={s.status} /> : null}
      {s.lines.map((l) => (
        <Text key={l}>{l}</Text>
      ))}
    </Card>
  );
}

/** Builds a preview component around one data hook (keeps the rules of hooks happy). */
function preview<T>(useData: (jobId?: string) => UseQueryResult<T>, summarize: (d: T) => Summary) {
  return function PreviewComponent({ jobId }: { jobId?: string }) {
    return <Preview query={useData(jobId)} summarize={summarize} />;
  };
}

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

/* One tiny component per key so each calls exactly one hook. */
const previews: Record<DataKey, (p: { jobId?: string }) => React.JSX.Element> = {
  services: preview(
    () => useServices(),
    (d) => ({
      lines: [
        count(d.length, 'service'),
        ...d.map((s) => `${s.name} · from ${formatPaise(s.fromPrice)}`),
      ],
    }),
  ),
  vehicles: preview(
    () => useVehicles(),
    (d) => ({
      lines: d.map(
        (v) => `${v.brand} ${v.model} · ${v.plateNumber}${v.isDefault ? ' (default)' : ''}`,
      ),
    }),
  ),
  addresses: preview(
    () => useAddresses(),
    (d) => ({ lines: d.map((a) => `${a.label ?? 'Saved'}: ${a.addressLine}`) }),
  ),
  estimate: preview(
    () => useEstimate('svc-tyre', '2W'),
    (d) => ({
      lines: [
        `Visit fee ${formatPaise(d.visitFee)}`,
        `Estimate ${formatPaiseRange(d.totalMin, d.totalMax)}`,
      ],
    }),
  ),
  activeJob: preview(
    () => useActiveJob(),
    (d) =>
      d
        ? {
            status: d.status,
            lines: [
              `${d.code} · ${d.service.name}`,
              d.mechanic
                ? `${d.mechanic.name}, ${d.etaMinutes ?? '?'} min away`
                : 'Finding a mechanic',
            ],
          }
        : { lines: ['No active job'] },
  ),
  job: preview(
    (jobId?: string) => useJob(jobId ?? 'job-accepted'),
    (d) => ({
      status: d.status,
      lines: [
        `${d.code} · ${d.service.name}`,
        `${d.vehicle.brand} ${d.vehicle.model}`,
        d.pickup.address,
        `Estimate ${formatPaiseRange(d.estimateMin, d.estimateMax)}`,
      ],
    }),
  ),
  customerHistory: preview(
    () => useJobHistory('customer'),
    (d) => ({
      lines: d.map(
        (j) =>
          `${j.code} · ${j.service.name} · ${j.finalAmount ? formatPaise(j.finalAmount) : j.status}`,
      ),
    }),
  ),
  mechanicHistory: preview(
    () => useJobHistory('mechanic'),
    (d) => ({
      lines: d.map(
        (j) =>
          `${j.code} · ${j.service.name} · ${j.finalAmount ? formatPaise(j.finalAmount) : j.status}`,
      ),
    }),
  ),
  quote: preview(
    (jobId?: string) => useQuote(jobId ?? 'job-quote_pending'),
    (d) => ({
      lines: d
        ? [
            ...d.items.map((i) => `${i.description} · ${formatPaise(i.amount)}`),
            `Total ${formatPaise(d.total)} (v${d.version})`,
          ]
        : ['No quote yet'],
    }),
  ),
  invoice: preview(
    (jobId?: string) => useInvoice(jobId ?? 'job-paid'),
    (d) => ({ lines: [d.invoiceNumber, `Total ${formatPaise(d.total)} incl. GST`] }),
  ),
  customerNotifications: preview(
    () => useNotifications('customer'),
    (d) => ({ lines: d.map((n) => `${n.readAt ? '' : '● '}${n.title}`) }),
  ),
  mechanicNotifications: preview(
    () => useNotifications('mechanic'),
    (d) => ({ lines: d.map((n) => `${n.readAt ? '' : '● '}${n.title}`) }),
  ),
  offers: preview(
    () => useOffers(),
    (d) => ({ lines: d.map((o) => `${o.code} · ${o.title}`) }),
  ),
  mechanicProfile: preview(
    () => useMechanicProfile(),
    (d) => ({
      lines: [
        `${d.name} · KYC ${d.kycStatus}`,
        `★ ${d.ratingAvg.toFixed(1)} (${d.ratingCount})`,
        ...d.documents.map((doc) => `${doc.docType}: ${doc.status}`),
      ],
    }),
  ),
  incomingOffer: preview(
    () => useIncomingOffer(),
    (d) =>
      d
        ? {
            lines: [
              `${d.job.service.name} · ${(d.distanceM / 1000).toFixed(1)} km`,
              `Earn ${formatPaise(d.estEarning)}`,
              d.job.pickup.address,
            ],
          }
        : { lines: ['No offer'] },
  ),
  earningsDay: preview(
    () => useEarnings('day'),
    (d) => ({
      lines: [
        `Today ${formatPaise(d.net)} net · ${count(d.jobs, 'job')}`,
        `Commission ${formatPaise(d.commission)}`,
        `Cash owed ${formatPaise(d.cashOwed)}`,
      ],
    }),
  ),
  earningsWeek: preview(
    () => useEarnings('week'),
    (d) => ({
      lines: [
        `This week ${formatPaise(d.net)} net · ${count(d.jobs, 'job')}`,
        `Gross ${formatPaise(d.gross)} · commission ${formatPaise(d.commission)}`,
      ],
    }),
  ),
  ledger: preview(
    () => useLedger(),
    (d) => ({ lines: d.map((e) => `${e.entryType} · ${formatPaise(e.amount)}`) }),
  ),
  payouts: preview(
    () => usePayouts(),
    (d) => ({
      lines: d.map(
        (p) => `${p.periodStart} → ${p.periodEnd} · ${formatPaise(p.net)} · ${p.status}`,
      ),
    }),
  ),
  reviews: preview(
    () => useMechanicReviews(),
    (d) => ({ lines: d.map((r) => `${'★'.repeat(r.rating)} ${r.reviewerName}`) }),
  ),
  catalogueOptions: preview(
    () => useCatalogueOptions(),
    (d) => ({
      lines: [count(d.skills.length, 'skill'), count(d.equipment.length, 'equipment option')],
    }),
  ),
};

export function DataPreview({ dataKey, jobId }: { dataKey: DataKey; jobId?: string }) {
  const Component = previews[dataKey];
  return (
    <View>
      <Component jobId={jobId} />
    </View>
  );
}

const styles = StyleSheet.create({ card: { gap: space[2] } });
