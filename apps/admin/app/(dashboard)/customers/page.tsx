'use client';

import { type Column, DataTable } from '@/components/DataTable';
import { KpiCard, PageHeader, StatusPill } from '@/components/ui';
import { formatDate, formatPaise } from '@/lib/format';
import { customers } from '@/lib/mocks/data';
import type { CustomerRow } from '@/lib/mocks/types';

const columns: Column<CustomerRow>[] = [
  {
    key: 'name',
    header: 'Name',
    render: (c) => <span className="font-semibold">{c.name}</span>,
    value: (c) => c.name,
  },
  {
    key: 'phone',
    header: 'Phone',
    render: (c) => <span className="tabular-nums">{c.phone}</span>,
    value: (c) => c.phone,
  },
  {
    key: 'email',
    header: 'Email',
    render: (c) => c.email ?? <span className="text-textSecondary">—</span>,
    value: (c) => c.email ?? '',
  },
  { key: 'jobs', header: 'Jobs', render: (c) => c.jobs, value: (c) => c.jobs, align: 'right' },
  {
    key: 'spent',
    header: 'Spent',
    render: (c) => formatPaise(c.spent),
    value: (c) => c.spent,
    align: 'right',
  },
  {
    key: 'rating',
    header: 'Rating',
    render: (c) => `★ ${c.rating.toFixed(1)}`,
    value: (c) => c.rating,
    align: 'right',
  },
  {
    key: 'status',
    header: 'Status',
    render: (c) => <StatusPill status={c.status} />,
    value: (c) => c.status,
  },
  {
    key: 'joined',
    header: 'Joined',
    render: (c) => formatDate(c.joinedAt),
    value: (c) => c.joinedAt,
  },
];

export default function CustomersPage() {
  return (
    <>
      <PageHeader title="Customers" description="Everyone who books on Garage." />
      <div className="grid grid-cols-2 gap-g3 lg:grid-cols-4">
        <KpiCard label="Customers" value={customers.length} />
        <KpiCard label="With a booking" value={customers.filter((c) => c.jobs > 0).length} />
        <KpiCard
          label="Lifetime spend"
          value={formatPaise(customers.reduce((s, c) => s + c.spent, 0))}
        />
        <KpiCard label="Blocked" value={customers.filter((c) => c.status === 'blocked').length} />
      </div>
      <DataTable
        rows={customers}
        columns={columns}
        rowKey={(c) => c.id}
        search={(c) => `${c.name} ${c.phone} ${c.email ?? ''}`}
        filters={[{ label: 'Status', options: ['active', 'blocked'], value: (c) => c.status }]}
        exportName="customers"
      />
    </>
  );
}
