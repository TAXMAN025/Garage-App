'use client';

import { useState } from 'react';
import { type Column, DataTable } from '@/components/DataTable';
import { useNotice } from '@/components/Notice';
import { Button, KpiCard, PageHeader, StatusPill } from '@/components/ui';
import { formatPaise } from '@/lib/format';
import { payouts as initial } from '@/lib/mocks/data';
import type { PayoutRow } from '@/lib/mocks/types';

const columns: Column<PayoutRow>[] = [
  {
    key: 'mechanic',
    header: 'Mechanic',
    render: (p) => <span className="font-semibold">{p.mechanic}</span>,
    value: (p) => p.mechanic,
  },
  { key: 'period', header: 'Period', render: (p) => p.period, value: (p) => p.period },
  {
    key: 'gross',
    header: 'Gross',
    render: (p) => formatPaise(p.gross),
    value: (p) => p.gross,
    align: 'right',
  },
  {
    key: 'cash',
    header: 'Cash commission',
    render: (p) => `−${formatPaise(p.cashAdjusted)}`,
    value: (p) => p.cashAdjusted,
    align: 'right',
  },
  {
    key: 'net',
    header: 'Net',
    render: (p) => <span className="font-semibold">{formatPaise(p.net)}</span>,
    value: (p) => p.net,
    align: 'right',
  },
  {
    key: 'status',
    header: 'Status',
    render: (p) => <StatusPill status={p.status} />,
    value: (p) => p.status,
  },
];

export default function PayoutsPage() {
  const notice = useNotice();
  const [rows, setRows] = useState(initial);
  const pending = rows.filter((p) => p.status === 'pending');
  return (
    <>
      <PageHeader
        title="Payouts"
        description="Weekly transfers via Razorpay Route. Every payout writes ledger entries."
        actions={
          <Button
            disabled={!pending.length}
            onClick={() => {
              setRows(
                rows.map((p) => (p.status === 'pending' ? { ...p, status: 'processing' } : p)),
              );
              notice.show(
                `${pending.length} payouts sent for processing · ${formatPaise(pending.reduce((s, p) => s + p.net, 0))}`,
              );
            }}
          >
            Process {pending.length} pending
          </Button>
        }
      />
      {notice.node}
      <div className="grid grid-cols-2 gap-g3 lg:grid-cols-4">
        <KpiCard
          label="Pending"
          value={formatPaise(pending.reduce((s, p) => s + p.net, 0))}
          hint={`${pending.length} mechanics`}
        />
        <KpiCard label="Processing" value={rows.filter((p) => p.status === 'processing').length} />
        <KpiCard
          label="Paid last week"
          value={formatPaise(
            rows.filter((p) => p.status === 'paid').reduce((s, p) => s + p.net, 0),
          )}
        />
        <KpiCard
          label="Failed"
          value={rows.filter((p) => p.status === 'failed').length}
          hint="retry needed"
        />
      </div>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(p) => p.id}
        search={(p) => p.mechanic}
        filters={[
          {
            label: 'Status',
            options: ['pending', 'processing', 'paid', 'failed'],
            value: (p) => p.status,
          },
        ]}
        exportName="payouts"
      />
    </>
  );
}
