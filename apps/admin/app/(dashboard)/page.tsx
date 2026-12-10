'use client';

import { JobStatus } from '@garage/shared-types';
import Link from 'next/link';
import { Bars } from '@/components/Bars';
import { SuratMap } from '@/components/SuratMap';
import { Card, JobStatusPill, KpiCard, PageHeader } from '@/components/ui';
import { ago, formatDate, formatNumber, formatPaise, formatPct } from '@/lib/format';
import { dailyStats, liveJobs, mechanics } from '@/lib/mocks/data';

export default function DashboardPage() {
  const online = mechanics.filter((m) => m.isOnline);
  const today = dailyStats[dailyStats.length - 1]!;
  const yesterday = dailyStats[dailyStats.length - 2]!;
  const attention = liveJobs.filter(
    (j) =>
      j.isSos ||
      (j.status === JobStatus.Searching && j.ageMinutes > 5) ||
      j.status === JobStatus.Escalated ||
      (j.status === JobStatus.QuotePending && j.ageMinutes > 10),
  );
  const delta = (a: number, b: number) =>
    `${a >= b ? '▲' : '▼'} ${Math.abs(((a - b) / Math.max(1, b)) * 100).toFixed(0)}%`;

  return (
    <>
      <PageHeader title="Dashboard" description="Surat right now" />
      <div className="grid grid-cols-2 gap-g3 lg:grid-cols-6">
        <KpiCard
          label="Live jobs"
          tone="blue"
          value={liveJobs.length}
          hint={`${liveJobs.filter((j) => j.status === JobStatus.Searching).length} searching`}
        />
        <KpiCard
          label="Mechanics online"
          tone="mint"
          value={online.length}
          hint={`of ${mechanics.filter((m) => m.kycStatus === 'approved').length} approved`}
        />
        <KpiCard
          label="Jobs today"
          tone="lilac"
          value={today.jobs}
          trend={{ value: delta(today.jobs, yesterday.jobs), good: today.jobs >= yesterday.jobs }}
        />
        <KpiCard
          label="GMV today"
          tone="sun"
          value={formatPaise(today.gmv)}
          trend={{ value: delta(today.gmv, yesterday.gmv), good: today.gmv >= yesterday.gmv }}
        />
        <KpiCard
          label="Avg ETA"
          tone="peach"
          value={`${today.avgEtaMin} min`}
          trend={{
            value: `${today.avgEtaMin - yesterday.avgEtaMin >= 0 ? '+' : ''}${today.avgEtaMin - yesterday.avgEtaMin} min`,
            good: today.avgEtaMin <= yesterday.avgEtaMin,
          }}
        />
        <KpiCard
          label="Cancel rate"
          value={formatPct(today.cancelRate)}
          trend={{
            value: delta(today.cancelRate, yesterday.cancelRate),
            good: today.cancelRate <= yesterday.cancelRate,
          }}
        />
      </div>
      <div className="grid gap-g4 lg:grid-cols-[2fr_1fr]">
        <Card
          title="Live map"
          action={
            <Link href="/live-ops" className="text-label text-primary">
              Open live ops →
            </Link>
          }
        >
          <SuratMap
            markers={[
              ...online.flatMap((m) =>
                m.location
                  ? [{ id: m.id, point: m.location, kind: 'mechanic' as const, label: m.name }]
                  : [],
              ),
              ...liveJobs.map((j) => ({
                id: j.id,
                point: j.location,
                kind: j.isSos ? ('sos' as const) : ('job' as const),
                label: `${j.code} · ${j.service}`,
              })),
            ]}
          />
        </Card>
        <Card title={`Needs attention · ${attention.length}`}>
          {attention.length === 0 ? <p className="text-textSecondary">All clear.</p> : null}
          <ul className="flex flex-col gap-g2">
            {attention.map((j) => (
              <li key={j.id}>
                <Link
                  href={`/live-ops/${j.id}`}
                  className="flex flex-col gap-g1 rounded-md border border-border p-g3 transition-colors hover:bg-bgTint"
                >
                  <span className="flex items-center justify-between gap-g2">
                    <span className="text-bodyStrong">{j.code}</span>
                    {j.isSos ? (
                      <span className="text-overline uppercase text-danger">SOS</span>
                    ) : (
                      <JobStatusPill status={j.status} />
                    )}
                  </span>
                  <span className="text-caption text-textSecondary">
                    {j.service} · {j.pickup} · {ago(j.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card title="Jobs, last 14 days">
        <Bars
          data={dailyStats.map((d) => ({
            label: formatDate(d.date).split(' ')[0]!,
            value: d.jobs,
          }))}
          format={formatNumber}
        />
      </Card>
    </>
  );
}
