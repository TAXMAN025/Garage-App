'use client';

import { useState } from 'react';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { ago } from '@/lib/format';
import { tickets as initial } from '@/lib/mocks/data';
import type { TicketRow } from '@/lib/mocks/types';

const ORDER = { urgent: 0, high: 1, normal: 2, low: 3 } as const;

export default function SupportPage() {
  const notice = useNotice();
  const [rows, setRows] = useState(
    [...initial].sort((a, b) => ORDER[a.priority] - ORDER[b.priority]),
  );
  const [selectedId, setSelectedId] = useState(rows[0]?.id ?? null);
  const [reply, setReply] = useState('');
  const t = rows.find((x) => x.id === selectedId) ?? null;
  const update = (patch: Partial<TicketRow>) =>
    t && setRows(rows.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));

  return (
    <>
      <PageHeader title="Support tickets" description="Urgent and safety tickets first." />
      {notice.node}
      <div className="grid gap-g4 lg:grid-cols-[1fr_1.4fr]">
        <Card
          title={`Open · ${rows.filter((x) => x.status === 'open' || x.status === 'in_progress').length}`}
        >
          <ul className="flex flex-col gap-g1">
            {rows.map((x) => (
              <li key={x.id}>
                <button
                  onClick={() => setSelectedId(x.id)}
                  className={`flex w-full flex-col gap-g1 rounded-md px-g3 py-g2 text-left ${x.id === selectedId ? 'bg-selected' : 'hover:bg-bgTint'}`}
                >
                  <span className="flex items-center justify-between gap-g2">
                    <span className="text-bodyStrong">{x.subject}</span>
                    <StatusPill status={x.priority} />
                  </span>
                  <span className="text-caption text-textSecondary">
                    {x.raisedBy} ({x.role}) · {x.category.replace('_', ' ')} · {ago(x.at)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        {t ? (
          <Card title={t.subject} action={<StatusPill status={t.status} />}>
            <div className="flex flex-wrap gap-g3 text-caption text-textSecondary">
              <span>{t.id}</span>
              <span>Job: {t.jobCode ?? '—'}</span>
              <span>Assigned: {t.assignedTo ?? 'nobody'}</span>
            </div>
            <Field label="Reply to the user">
              <textarea
                className={`${inputClass} h-28 py-g3`}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Hi, we've looked into this…"
              />
            </Field>
            <div className="flex flex-wrap gap-g2">
              <Button
                disabled={!reply.trim()}
                onClick={() => {
                  update({ status: 'in_progress', assignedTo: t.assignedTo ?? 'You' });
                  setReply('');
                  notice.show('Reply sent by SMS and in-app');
                }}
              >
                Send reply
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  update({ assignedTo: 'You' });
                  notice.show('Assigned to you', 'info');
                }}
              >
                Assign to me
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  update({ status: 'resolved' });
                  notice.show('Ticket resolved');
                }}
              >
                Resolve
              </Button>
            </div>
          </Card>
        ) : null}
      </div>
    </>
  );
}
