'use client';

import type { AdminCustomerRow, Page } from '@garage/shared-types';
import { type Column, DataTable } from '@/components/DataTable';
import { LoadState } from '@/components/Loading';
import { useNotice } from '@/components/Notice';
import { Button, KpiCard, PageHeader, StatusPill } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { formatDate } from '@/lib/format';

export default function CustomersPage() {
  const list = useApi<Page<AdminCustomerRow>>('/admin/customers?pageSize=100');
  const notice = useNotice();
  const rows = list.data?.items ?? [];

  const toggleBlock = async (c: AdminCustomerRow) => {
    const status = c.status === 'blocked' ? 'active' : 'blocked';
    try {
      await api(`/admin/users/${c.id}/status`, { method: 'PATCH', body: { status } });
      notice.show(
        `${c.name ?? c.phone ?? c.email} ${status === 'blocked' ? 'blocked and signed out' : 'unblocked'}`,
        status === 'blocked' ? 'danger' : 'success',
      );
      list.reload();
    } catch (e) {
      notice.show((e as Error).message, 'danger');
    }
  };

  const columns: Column<AdminCustomerRow>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (c) => <span className="font-semibold">{c.name ?? '—'}</span>,
      value: (c) => c.name ?? '',
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (c) => (
        <span className="tabular-nums">
          {c.phone ?? '—'}{' '}
          {c.phone && !c.phoneVerified ? (
            <span className="text-caption text-warning">unverified</span>
          ) : null}
        </span>
      ),
      value: (c) => c.phone ?? '',
    },
    {
      key: 'email',
      header: 'Email',
      render: (c) => c.email ?? <span className="text-textSecondary">—</span>,
      value: (c) => c.email ?? '',
    },
    {
      key: 'vehicles',
      header: 'Vehicles',
      render: (c) => c.vehicles,
      value: (c) => c.vehicles,
      align: 'right',
    },
    { key: 'jobs', header: 'Jobs', render: (c) => c.jobs, value: (c) => c.jobs, align: 'right' },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <StatusPill status={c.status} />,
      value: (c) => c.status,
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (c) => formatDate(c.createdAt),
      value: (c) => c.createdAt,
    },
    {
      key: 'actions',
      header: '',
      render: (c) => (
        <Button size="sm" variant="ghost" onClick={() => void toggleBlock(c)}>
          {c.status === 'blocked' ? 'Unblock' : 'Block'}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        description="Everyone who books on Garage. Blocking signs them out everywhere."
      />
      {notice.node}
      <div className="grid grid-cols-2 gap-g3 lg:grid-cols-4">
        <KpiCard label="Customers" value={list.data?.total ?? '…'} />
        <KpiCard label="Phone verified" value={rows.filter((c) => c.phoneVerified).length} />
        <KpiCard label="With a booking" value={rows.filter((c) => c.jobs > 0).length} />
        <KpiCard label="Blocked" value={rows.filter((c) => c.status === 'blocked').length} />
      </div>
      <LoadState loading={list.loading} error={list.error} onRetry={list.reload} />
      {list.data ? (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(c) => c.id}
          search={(c) => `${c.name ?? ''} ${c.phone ?? ''} ${c.email ?? ''}`}
          filters={[{ label: 'Status', options: ['active', 'blocked'], value: (c) => c.status }]}
          exportName="customers"
          empty="No customers yet"
        />
      ) : null}
    </>
  );
}
