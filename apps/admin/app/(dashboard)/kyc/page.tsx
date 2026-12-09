'use client';

import { FileImage } from 'lucide-react';
import { useState } from 'react';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { ago } from '@/lib/format';
import { kycQueue } from '@/lib/mocks/data';
import type { MechanicRow } from '@/lib/mocks/types';

const REASONS = [
  'Photo is blurry',
  'Name does not match',
  'Document expired',
  'Wrong document type',
];

export default function KycPage() {
  const notice = useNotice();
  const [queue, setQueue] = useState<MechanicRow[]>(kycQueue);
  const [selectedId, setSelectedId] = useState(kycQueue[0]?.id ?? null);
  const [reason, setReason] = useState(REASONS[0]!);
  const selected = queue.find((m) => m.id === selectedId) ?? null;

  const decide = (m: MechanicRow, approve: boolean) => {
    setQueue(queue.filter((x) => x.id !== m.id));
    setSelectedId(queue.find((x) => x.id !== m.id)?.id ?? null);
    notice.show(
      approve
        ? `${m.name} approved. They can go online now.`
        : `${m.name} rejected: ${reason}. They were notified.`,
      approve ? 'success' : 'danger',
    );
  };

  return (
    <>
      <PageHeader
        title="KYC review"
        description="Check documents and approve mechanics. Only the last 4 digits of ID numbers are stored."
      />
      {notice.node}
      <div className="grid gap-g4 lg:grid-cols-[1fr_2fr]">
        <Card title={`Queue · ${queue.length}`}>
          {queue.length === 0 ? <p className="text-textSecondary">Queue is empty.</p> : null}
          <ul className="flex flex-col gap-g1">
            {queue.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => setSelectedId(m.id)}
                  className={`flex w-full items-center justify-between rounded-sm px-g3 py-g2 text-left ${m.id === selectedId ? 'bg-selected' : 'hover:bg-bgTint'}`}
                >
                  <span className="flex flex-col">
                    <span className="text-bodyStrong">{m.name}</span>
                    <span className="text-caption text-textSecondary">
                      {m.zone} · joined {ago(m.joinedAt)}
                    </span>
                  </span>
                  <StatusPill status={m.kycStatus} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
        {selected ? (
          <Card
            title={selected.name}
            action={
              <span className="text-caption text-textSecondary tabular-nums">{selected.phone}</span>
            }
          >
            <div className="flex flex-wrap gap-g2 text-caption text-textSecondary">
              <span>Skills: {selected.skills.join(', ')}</span>
              <span>· Vehicles: {selected.vehicleTypes.join(', ')}</span>
            </div>
            <div className="grid gap-g3 sm:grid-cols-3">
              {selected.documents.map((d) => (
                <div
                  key={d.type}
                  className="flex flex-col gap-g2 rounded-md border border-border p-g3"
                >
                  <div className="flex aspect-[4/3] items-center justify-center rounded-sm bg-bgTint text-textSecondary">
                    <FileImage size={32} aria-hidden />
                  </div>
                  <span className="text-bodyStrong">{d.type}</span>
                  {d.last4 ? (
                    <span className="text-caption tabular-nums text-textSecondary">
                      •••• {d.last4}
                    </span>
                  ) : null}
                  <span className="text-caption text-textSecondary">
                    Opens via a 5-minute presigned URL
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-g3 border-t border-border pt-g4">
              <Button onClick={() => decide(selected, true)}>Approve</Button>
              <Field label="Reject reason">
                <select
                  className={inputClass}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                >
                  {REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </Field>
              <Button variant="danger" onClick={() => decide(selected, false)}>
                Reject
              </Button>
            </div>
          </Card>
        ) : (
          <Card title="Nothing selected">
            <p className="text-textSecondary">Pick a mechanic from the queue.</p>
          </Card>
        )}
      </div>
    </>
  );
}
