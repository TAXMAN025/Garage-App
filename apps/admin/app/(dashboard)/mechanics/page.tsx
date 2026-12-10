'use client';

import type { AdminMechanicRow, Page } from '@garage/shared-types';
import Link from 'next/link';
import { type Column, DataTable } from '@/components/DataTable';
import { LoadState } from '@/components/Loading';
import { useNotice } from '@/components/Notice';
import { Button, KpiCard, PageHeader, StatusPill } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useSession } from '@/lib/session';

export default function MechanicsPage() {
  const list = useApi<Page<AdminMechanicRow>>('/admin/mechanics?pageSize=100');
  const notice = useNotice();
  const session = useSession();
  const rows = list.data?.items ?? [];

  const toggleBlock = async (m: AdminMechanicRow) => {
    const status = m.status === 'blocked' ? 'active' : 'blocked';
    try {
      await api(`/admin/users/${m.id}/status`, { method: 'PATCH', body: { status } });
      notice.show(
        `${m.name ?? m.phone} ${status === 'blocked' ? 'blocked and signed out' : 'unblocked'}`,
        status === 'blocked' ? 'danger' : 'success',
      );
      list.reload();
    } catch (e) {
      notice.show((e as Error).message, 'danger');
    }
  };

  const columns: Column<AdminMechanicRow>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (m) => <span className="font-semibold">{m.name ?? '—'}</span>,
      value: (m) => m.name ?? '',
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (m) => <span className="tabular-nums">{m.phone ?? '—'}</span>,
      value: (m) => m.phone ?? '',
    },
    {
      key: 'area',
      header: 'Area',
      render: (m) => m.homeArea ?? '—',
      value: (m) => m.homeArea ?? '',
    },
    {
      key: 'kyc',
      header: 'KYC',
      render: (m) => <StatusPill status={m.kycStatus} />,
      value: (m) => m.kycStatus,
    },
    {
      key: 'skills',
      header: 'Skills',
      render: (m) => <span className="text-caption">{m.skills.join(', ') || '—'}</span>,
    },
    { key: 'vehicles', header: 'Vehicles', render: (m) => m.vehicleTypes.join(', ') || '—' },
    {
      key: 'jobs',
      header: 'Jobs',
      render: (m) => m.jobsCompleted,
      value: (m) => m.jobsCompleted,
      align: 'right',
    },
    {
      key: 'status',
      header: 'Account',
      render: (m) => <StatusPill status={m.status} />,
      value: (m) => m.status,
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (m) => formatDate(m.createdAt),
      value: (m) => m.createdAt,
    },
    {
      key: 'actions',
      header: '',
      render: (m) => (
        <div className="flex gap-g2">
          {m.kycStatus === 'submitted' && session && session.role !== 'support' ? (
            <Link href="/kyc" className="text-primary">
              Review
            </Link>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => void toggleBlock(m)}>
            {m.status === 'blocked' ? 'Unblock' : 'Block'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Mechanics" description="Partners and their KYC state." />
      {notice.node}
      <div className="grid grid-cols-2 gap-g3 lg:grid-cols-4">
        <KpiCard label="Approved" value={rows.filter((m) => m.kycStatus === 'approved').length} />
        <KpiCard label="Online now" value={rows.filter((m) => m.isOnline).length} />
        <KpiCard
          label="Waiting for review"
          value={rows.filter((m) => m.kycStatus === 'submitted').length}
        />
        <KpiCard label="Blocked" value={rows.filter((m) => m.status === 'blocked').length} />
      </div>
      <LoadState loading={list.loading} error={list.error} onRetry={list.reload} />
      {list.data ? (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(m) => m.id}
          search={(m) => `${m.name ?? ''} ${m.phone ?? ''} ${m.homeArea ?? ''}`}
          filters={[
            {
              label: 'KYC',
              options: ['approved', 'submitted', 'pending', 'rejected', 'suspended'],
              value: (m) => m.kycStatus,
            },
            { label: 'Account', options: ['active', 'blocked'], value: (m) => m.status },
          ]}
          exportName="mechanics"
          empty="No mechanics yet"
        />
      ) : null}
    </>
  );
}
