'use client';

import { useState } from 'react';
import { Bars } from '@/components/Bars';
import { type Column, DataTable } from '@/components/DataTable';
import { Card, inputClass, KpiCard, PageHeader } from '@/components/ui';
import { formatDate, formatNumber, formatPaise, formatPct } from '@/lib/format';
import { dailyStats } from '@/lib/mocks/data';

type Row = (typeof dailyStats)[number];
const METRICS = {
  jobs: { label: 'Jobs', get: (d: Row) => d.jobs, fmt: formatNumber },
  gmv: { label: 'GMV', get: (d: Row) => d.gmv, fmt: formatPaise },
  commission: { label: 'Commission', get: (d: Row) => d.commission, fmt: formatPaise },
  eta: { label: 'Avg ETA (min)', get: (d: Row) => d.avgEtaMin, fmt: (v: number) => `${v} min` },
} as const;

const columns: Column<Row>[] = [
  { key: 'date', header: 'Date', render: (d) => formatDate(d.date), value: (d) => d.date },
  { key: 'jobs', header: 'Jobs', render: (d) => d.jobs, value: (d) => d.jobs, align: 'right' },
  {
    key: 'gmv',
    header: 'GMV',
    render: (d) => formatPaise(d.gmv),
    value: (d) => d.gmv / 100,
    align: 'right',
  },
  {
    key: 'commission',
    header: 'Commission',
    render: (d) => formatPaise(d.commission),
    value: (d) => d.commission / 100,
    align: 'right',
  },
  {
    key: 'eta',
    header: 'Avg ETA',
    render: (d) => `${d.avgEtaMin} min`,
    value: (d) => d.avgEtaMin,
    align: 'right',
  },
  {
    key: 'cancel',
    header: 'Cancel rate',
    render: (d) => formatPct(d.cancelRate),
    value: (d) => d.cancelRate,
    align: 'right',
  },
];

export default function ReportsPage() {
  const [metric, setMetric] = useState<keyof typeof METRICS>('jobs');
  const m = METRICS[metric];
  return (
    <>
      <PageHeader title="Reports" description="Last 14 days. Export what you see as CSV." />
      <div className="grid grid-cols-2 gap-g3 lg:grid-cols-4">
        <KpiCard label="Jobs" value={formatNumber(dailyStats.reduce((s, d) => s + d.jobs, 0))} />
        <KpiCard label="GMV" value={formatPaise(dailyStats.reduce((s, d) => s + d.gmv, 0))} />
        <KpiCard
          label="Commission"
          value={formatPaise(dailyStats.reduce((s, d) => s + d.commission, 0))}
        />
        <KpiCard
          label="Avg cancel rate"
          value={formatPct(dailyStats.reduce((s, d) => s + d.cancelRate, 0) / dailyStats.length)}
        />
      </div>
      <Card
        title={m.label}
        action={
          <select
            aria-label="Metric"
            className={`${inputClass} h-10`}
            value={metric}
            onChange={(e) => setMetric(e.target.value as keyof typeof METRICS)}
          >
            {Object.entries(METRICS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        }
      >
        <Bars
          data={dailyStats.map((d) => ({
            label: formatDate(d.date).split(' ')[0]!,
            value: m.get(d),
          }))}
          format={m.fmt}
          height={160}
        />
      </Card>
      <DataTable
        rows={dailyStats}
        columns={columns}
        rowKey={(d) => d.date}
        exportName="garage-daily-report"
      />
    </>
  );
}
