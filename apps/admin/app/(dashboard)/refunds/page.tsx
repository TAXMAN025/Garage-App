'use client';

import { useState } from 'react';
import { type Column, DataTable } from '@/components/DataTable';
import { useNotice } from '@/components/Notice';
import { Button, PageHeader, StatusPill } from '@/components/ui';
import { formatDateTime, formatPaise } from '@/lib/format';
import { refunds as initial } from '@/lib/mocks/data';
import type { RefundRow } from '@/lib/mocks/types';

export default function RefundsPage() {
  const notice = useNotice();
  const [rows, setRows] = useState(initial);
  const set = (id: string, status: RefundRow['status'], msg: string) => {
    setRows(rows.map((r) => (r.id === id ? { ...r, status } : r)));
    notice.show(msg, status === 'rejected' ? 'danger' : 'success');
  };

  const columns: Column<RefundRow>[] = [
    {
      key: 'id',
      header: 'Refund',
      render: (r) => <span className="font-semibold">{r.id}</span>,
      value: (r) => r.id,
    },
    { key: 'job', header: 'Job', render: (r) => r.jobCode, value: (r) => r.jobCode },
    { key: 'customer', header: 'Customer', render: (r) => r.customer, value: (r) => r.customer },
    { key: 'reason', header: 'Reason', render: (r) => r.reason },
    {
      key: 'amount',
      header: 'Amount',
      render: (r) => formatPaise(r.amount),
      value: (r) => r.amount,
      align: 'right',
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusPill status={r.status} />,
      value: (r) => r.status,
    },
    { key: 'at', header: 'Requested', render: (r) => formatDateTime(r.at), value: (r) => r.at },
    {
      key: 'actions',
      header: '',
      render: (r) =>
        r.status === 'requested' ? (
          <span className="flex gap-g2">
            <Button
              size="sm"
              onClick={() =>
                set(r.id, 'processing', `Refund of ${formatPaise(r.amount)} sent to Razorpay`)
              }
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => set(r.id, 'rejected', `Refund ${r.id} rejected`)}
            >
              Reject
            </Button>
          </span>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title="Refunds"
        description="Approving starts a Razorpay refund; the ledger is adjusted when it settles."
      />
      {notice.node}
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        search={(r) => `${r.id} ${r.jobCode} ${r.customer}`}
        filters={[
          {
            label: 'Status',
            options: ['requested', 'processing', 'refunded', 'rejected'],
            value: (r) => r.status,
          },
        ]}
        exportName="refunds"
      />
    </>
  );
}
