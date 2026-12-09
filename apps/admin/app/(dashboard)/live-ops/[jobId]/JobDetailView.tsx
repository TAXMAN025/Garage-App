'use client';

import { jobStatusLabel, JobStatus } from '@garage/shared-types';
import Link from 'next/link';
import { useState } from 'react';
import { useNotice } from '@/components/Notice';
import { SuratMap } from '@/components/SuratMap';
import { Timeline } from '@/components/Timeline';
import { Button, Card, Field, inputClass, JobStatusPill, PageHeader, Stat } from '@/components/ui';
import { formatDateTime, formatPaise } from '@/lib/format';
import { mechanics } from '@/lib/mocks/data';
import type { OpsJob } from '@/lib/mocks/types';

const ACTIVE: JobStatus[] = [
  JobStatus.Searching,
  JobStatus.Accepted,
  JobStatus.Arrived,
  JobStatus.InDiagnosis,
  JobStatus.QuotePending,
  JobStatus.InProgress,
];

export function JobDetailView({ job }: { job: OpsJob }) {
  const notice = useNotice();
  const [status, setStatus] = useState(job.status);
  const [mechanic, setMechanic] = useState(job.mechanic);
  const [reassignTo, setReassignTo] = useState('');
  const live = ACTIVE.includes(status);
  const candidates = mechanics.filter((m) => m.isOnline && m.name !== mechanic);

  return (
    <>
      <PageHeader
        title={job.code}
        description={`${job.service} · ${job.vehicleType} · ${job.zone}`}
        actions={
          <>
            <Link href="/live-ops" className="self-center text-label text-primary">
              ← Live ops
            </Link>
            <JobStatusPill status={status} />
          </>
        }
      />
      {notice.node}
      {job.isSos ? (
        <div className="rounded-md bg-dangerBg px-g4 py-g3 text-bodyStrong text-onStatusBg">
          SOS raised on this job. Call the customer first.
        </div>
      ) : null}
      <div className="grid gap-g4 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-g4">
          <Card title="Details">
            <Stat label="Customer" value={job.customer} />
            <Stat label="Mechanic" value={mechanic ?? '—'} />
            <Stat label="Pickup" value={job.pickup} />
            <Stat label="Estimate" value={formatPaise(job.estimate)} />
            <Stat label="Final" value={job.final ? formatPaise(job.final) : '—'} />
            <Stat label="Created" value={formatDateTime(job.createdAt)} />
          </Card>
          <Card title="Location">
            <SuratMap
              height={280}
              markers={[
                {
                  id: job.id,
                  point: job.location,
                  kind: job.isSos ? 'sos' : 'job',
                  label: job.pickup,
                },
              ]}
            />
          </Card>
        </div>
        <div className="flex flex-col gap-g4">
          <Card title="Timeline">
            <Timeline
              items={job.events.map((e, i) => ({
                key: `${e.to}-${i}`,
                title: jobStatusLabel(e.to),
                meta: `${formatDateTime(e.at)} · ${e.actor}${e.note ? ` · ${e.note}` : ''}`,
                current: i === job.events.length - 1,
              }))}
            />
          </Card>
          <Card title="Actions">
            {!live ? <p className="text-textSecondary">This job is closed.</p> : null}
            <Field label="Reassign to an online mechanic">
              <select
                className={inputClass}
                value={reassignTo}
                onChange={(e) => setReassignTo(e.target.value)}
                disabled={!live}
              >
                <option value="">Choose mechanic…</option>
                {candidates.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name} · {m.zone} · ★{m.rating}
                  </option>
                ))}
              </select>
            </Field>
            <Button
              variant="secondary"
              disabled={!live || !reassignTo}
              onClick={() => {
                setMechanic(reassignTo);
                setStatus(JobStatus.Accepted);
                notice.show(`Reassigned to ${reassignTo}. Written to job_status_events.`);
                setReassignTo('');
              }}
            >
              Reassign
            </Button>
            <div className="flex gap-g2">
              <Button
                variant="secondary"
                disabled={!live}
                onClick={() => {
                  setStatus(JobStatus.Escalated);
                  notice.show('Escalated to towing: child job created.', 'info');
                }}
              >
                Escalate to tow
              </Button>
              <Button
                variant="danger"
                disabled={!live}
                onClick={() => {
                  setStatus(JobStatus.Cancelled);
                  notice.show('Job cancelled by admin. Mechanic freed.', 'danger');
                }}
              >
                Cancel job
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
