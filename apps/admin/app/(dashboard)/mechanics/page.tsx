'use client';

import { type Column, DataTable } from '@/components/DataTable';
import { KpiCard, PageHeader, StatusPill } from '@/components/ui';
import { formatPaise, formatPct } from '@/lib/format';
import { mechanics } from '@/lib/mocks/data';
import { ZONES } from '@/lib/mocks/seed';
import type { MechanicRow } from '@/lib/mocks/types';

const columns: Column<MechanicRow>[] = [
  {
    key: 'name',
    header: 'Name',
    render: (m) => <span className="font-semibold">{m.name}</span>,
    value: (m) => m.name,
  },
  { key: 'zone', header: 'Zone', render: (m) => m.zone, value: (m) => m.zone },
  {
    key: 'kyc',
    header: 'KYC',
    render: (m) => <StatusPill status={m.kycStatus} />,
    value: (m) => m.kycStatus,
  },
  {
    key: 'online',
    header: 'Online',
    render: (m) =>
      m.isOnline ? (
        <span className="text-success">● Online</span>
      ) : (
        <span className="text-textSecondary">Offline</span>
      ),
    value: (m) => (m.isOnline ? 1 : 0),
  },
  {
    key: 'skills',
    header: 'Skills',
    render: (m) => <span className="text-caption">{m.skills.join(', ')}</span>,
  },
  {
    key: 'rating',
    header: 'Rating',
    render: (m) => (m.rating ? `★ ${m.rating.toFixed(1)}` : '—'),
    value: (m) => m.rating,
    align: 'right',
  },
  { key: 'jobs', header: 'Jobs', render: (m) => m.jobs, value: (m) => m.jobs, align: 'right' },
  {
    key: 'accept',
    header: 'Acceptance',
    render: (m) => (m.acceptance ? formatPct(m.acceptance) : '—'),
    value: (m) => m.acceptance,
    align: 'right',
  },
  {
    key: 'owed',
    header: 'Cash owed',
    render: (m) => formatPaise(m.cashOwed),
    value: (m) => m.cashOwed,
    align: 'right',
  },
];

export default function MechanicsPage() {
  const approved = mechanics.filter((m) => m.kycStatus === 'approved');
  return (
    <>
      <PageHeader title="Mechanics" description="Partners, their KYC state and performance." />
      <div className="grid grid-cols-2 gap-g3 lg:grid-cols-4">
        <KpiCard label="Approved" value={approved.length} />
        <KpiCard label="Online now" value={mechanics.filter((m) => m.isOnline).length} />
        <KpiCard
          label="Awaiting KYC"
          value={
            mechanics.filter((m) => m.kycStatus === 'submitted' || m.kycStatus === 'pending').length
          }
        />
        <KpiCard
          label="Cash commission owed"
          value={formatPaise(mechanics.reduce((s, m) => s + m.cashOwed, 0))}
        />
      </div>
      <DataTable
        rows={mechanics}
        columns={columns}
        rowKey={(m) => m.id}
        search={(m) => `${m.name} ${m.phone} ${m.zone}`}
        filters={[
          {
            label: 'KYC',
            options: ['approved', 'submitted', 'pending', 'rejected', 'suspended'],
            value: (m) => m.kycStatus,
          },
          { label: 'Zone', options: ZONES, value: (m) => m.zone },
        ]}
        exportName="mechanics"
      />
    </>
  );
}
