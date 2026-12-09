'use client';

import { JobStatus } from '@garage/shared-types';
import { useState } from 'react';
import { type Column, DataTable } from '@/components/DataTable';
import { Button, JobStatusPill, PageHeader } from '@/components/ui';
import { ago, formatPaise } from '@/lib/format';
import { allJobs, liveJobs } from '@/lib/mocks/data';
import { ZONES } from '@/lib/mocks/seed';
import type { OpsJob } from '@/lib/mocks/types';

const columns: Column<OpsJob>[] = [
  { key: 'code', header: 'Job', render: (j) => j.code, value: (j) => j.code },
  {
    key: 'status',
    header: 'Status',
    render: (j) =>
      j.isSos ? (
        <span className="text-overline uppercase text-danger">SOS · {j.status}</span>
      ) : (
        <JobStatusPill status={j.status} />
      ),
    value: (j) => j.status,
  },
  {
    key: 'service',
    header: 'Service',
    render: (j) => `${j.service} · ${j.vehicleType}`,
    value: (j) => j.service,
  },
  { key: 'customer', header: 'Customer', render: (j) => j.customer, value: (j) => j.customer },
  {
    key: 'mechanic',
    header: 'Mechanic',
    render: (j) => j.mechanic ?? <span className="text-textSecondary">—</span>,
    value: (j) => j.mechanic ?? '',
  },
  { key: 'zone', header: 'Zone', render: (j) => j.zone, value: (j) => j.zone },
  {
    key: 'age',
    header: 'Age',
    render: (j) => ago(j.createdAt),
    value: (j) => j.ageMinutes,
    align: 'right',
  },
  {
    key: 'amount',
    header: 'Amount',
    render: (j) => formatPaise(j.final ?? j.estimate),
    value: (j) => j.final ?? j.estimate,
    align: 'right',
  },
];

export default function LiveOpsPage() {
  const [showAll, setShowAll] = useState(false);
  const rows = showAll ? allJobs : liveJobs;
  return (
    <>
      <PageHeader
        title="Live operations"
        description="Every active job. Open one to reassign, cancel or escalate."
        actions={
          <Button variant="secondary" size="sm" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Live only' : 'Include finished'}
          </Button>
        }
      />
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(j) => j.id}
        href={(j) => `/live-ops/${j.id}`}
        search={(j) => `${j.code} ${j.customer} ${j.mechanic ?? ''} ${j.pickup}`}
        filters={[
          { label: 'Status', options: Object.values(JobStatus), value: (j) => j.status },
          { label: 'Zone', options: ZONES, value: (j) => j.zone },
        ]}
        exportName="live-ops"
      />
    </>
  );
}
