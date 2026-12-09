'use client';

import { useState } from 'react';
import { type Column, DataTable } from '@/components/DataTable';
import { useNotice } from '@/components/Notice';
import { Button, PageHeader } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { reviews as initial } from '@/lib/mocks/data';
import type { ReviewRow } from '@/lib/mocks/types';

export default function ReviewsPage() {
  const notice = useNotice();
  const [rows, setRows] = useState(initial);
  const columns: Column<ReviewRow>[] = [
    { key: 'job', header: 'Job', render: (r) => r.jobCode, value: (r) => r.jobCode },
    {
      key: 'rating',
      header: 'Rating',
      render: (r) => (
        <span className={r.rating <= 2 ? 'text-danger' : 'text-warning'}>
          {'★'.repeat(r.rating)}
        </span>
      ),
      value: (r) => r.rating,
    },
    { key: 'from', header: 'From', render: (r) => r.from, value: (r) => r.from },
    { key: 'to', header: 'Mechanic', render: (r) => r.to, value: (r) => r.to },
    {
      key: 'comment',
      header: 'Comment',
      render: (r) => (
        <span className="text-caption">
          {r.comment ?? '—'}
          {r.tags.length ? ` · ${r.tags.join(', ')}` : ''}
        </span>
      ),
    },
    { key: 'at', header: 'Date', render: (r) => formatDate(r.at), value: (r) => r.at },
    {
      key: 'flag',
      header: '',
      render: (r) => (
        <Button
          size="sm"
          variant={r.flagged ? 'secondary' : 'ghost'}
          onClick={() => {
            setRows(rows.map((x) => (x.id === r.id ? { ...x, flagged: !x.flagged } : x)));
            notice.show(r.flagged ? 'Flag removed' : 'Flagged for follow-up', 'info');
          }}
        >
          {r.flagged ? 'Unflag' : 'Flag'}
        </Button>
      ),
    },
  ];
  return (
    <>
      <PageHeader
        title="Reviews"
        description="Ratings customers left for mechanics. Low ratings are flagged automatically."
      />
      {notice.node}
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.id}
        search={(r) => `${r.from} ${r.to} ${r.comment ?? ''}`}
        filters={[
          { label: 'Flagged', options: ['yes', 'no'], value: (r) => (r.flagged ? 'yes' : 'no') },
        ]}
        exportName="reviews"
      />
    </>
  );
}
