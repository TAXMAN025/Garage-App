'use client';

import { type Column, DataTable } from '@/components/DataTable';
import { KpiCard, PageHeader, StatusPill } from '@/components/ui';
import { formatDateTime, formatPaise } from '@/lib/format';
import { payments } from '@/lib/mocks/data';
import type { PaymentRow } from '@/lib/mocks/types';

const columns: Column<PaymentRow>[] = [
  {
    key: 'id',
    header: 'Payment',
    render: (p) => <span className="font-semibold">{p.id}</span>,
    value: (p) => p.id,
  },
  { key: 'job', header: 'Job', render: (p) => p.jobCode, value: (p) => p.jobCode },
  { key: 'customer', header: 'Customer', render: (p) => p.customer, value: (p) => p.customer },
  {
    key: 'method',
    header: 'Method',
    render: (p) => p.method.toUpperCase(),
    value: (p) => p.method,
  },
  {
    key: 'amount',
    header: 'Amount',
    render: (p) => formatPaise(p.amount),
    value: (p) => p.amount,
    align: 'right',
  },
  {
    key: 'status',
    header: 'Status',
    render: (p) => <StatusPill status={p.status} />,
    value: (p) => p.status,
  },
  {
    key: 'gateway',
    header: 'Razorpay ID',
    render: (p) => <span className="font-mono text-caption">{p.gatewayId ?? '—'}</span>,
    value: (p) => p.gatewayId ?? '',
  },
  { key: 'at', header: 'When', render: (p) => formatDateTime(p.at), value: (p) => p.at },
];

export default function PaymentsPage() {
  const sum = (s: PaymentRow['status'][]) =>
    payments.filter((p) => s.includes(p.status)).reduce((t, p) => t + p.amount, 0);
  return (
    <>
      <PageHeader
        title="Payments"
        description="Online payments are marked captured only from the signed Razorpay webhook."
      />
      <div className="grid grid-cols-2 gap-g3 lg:grid-cols-4">
        <KpiCard label="Captured online" value={formatPaise(sum(['captured']))} />
        <KpiCard label="Cash confirmed" value={formatPaise(sum(['cash_confirmed']))} />
        <KpiCard label="Refunded" value={formatPaise(sum(['refunded']))} />
        <KpiCard
          label="Failed"
          value={payments.filter((p) => p.status === 'failed').length}
          hint="payments"
        />
      </div>
      <DataTable
        rows={payments}
        columns={columns}
        rowKey={(p) => p.id}
        search={(p) => `${p.id} ${p.jobCode} ${p.customer} ${p.gatewayId ?? ''}`}
        filters={[
          {
            label: 'Status',
            options: ['captured', 'cash_confirmed', 'refunded', 'failed'],
            value: (p) => p.status,
          },
          {
            label: 'Method',
            options: ['upi', 'card', 'netbanking', 'wallet', 'cash'],
            value: (p) => p.method,
          },
        ]}
        exportName="payments"
      />
    </>
  );
}
