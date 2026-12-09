'use client';

import { useState } from 'react';
import { type Column, DataTable } from '@/components/DataTable';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { formatDate, formatNumber, formatPct } from '@/lib/format';
import { campaigns as initial } from '@/lib/mocks/data';
import { MOCK_NOW } from '@/lib/mocks/seed';
import type { CampaignRow } from '@/lib/mocks/types';

const AUDIENCES = [
  'All customers · Surat',
  'Customers with 4W',
  'Customers inactive 30 days',
  'Approved mechanics',
  'Mechanics offline 7 days',
];
const columns: Column<CampaignRow>[] = [
  {
    key: 'title',
    header: 'Campaign',
    render: (c) => <span className="font-semibold">{c.title}</span>,
    value: (c) => c.title,
  },
  { key: 'channel', header: 'Channel', render: (c) => c.channel, value: (c) => c.channel },
  { key: 'audience', header: 'Audience', render: (c) => c.audience },
  {
    key: 'sent',
    header: 'Sent',
    render: (c) => formatNumber(c.sent),
    value: (c) => c.sent,
    align: 'right',
  },
  {
    key: 'open',
    header: 'Open rate',
    render: (c) => (c.sent ? formatPct(c.opened / c.sent) : '—'),
    value: (c) => (c.sent ? c.opened / c.sent : 0),
    align: 'right',
  },
  {
    key: 'status',
    header: 'Status',
    render: (c) => <StatusPill status={c.status} />,
    value: (c) => c.status,
  },
  { key: 'at', header: 'Date', render: (c) => formatDate(c.at), value: (c) => c.at },
];

export default function NotificationsPage() {
  const notice = useNotice();
  const [rows, setRows] = useState(initial);
  const [form, setForm] = useState({
    title: '',
    body: '',
    channel: 'push' as CampaignRow['channel'],
    audience: AUDIENCES[0]!,
  });
  const submit = (status: CampaignRow['status']) => {
    if (form.title.trim().length < 4 || form.body.trim().length < 10)
      return notice.show('Add a title and a message (10+ characters)', 'danger');
    setRows([
      {
        id: `cmp-${rows.length + 1}`,
        title: form.title.trim(),
        channel: form.channel,
        audience: form.audience,
        status,
        sent: 0,
        opened: 0,
        at: new Date(MOCK_NOW).toISOString(),
      },
      ...rows,
    ]);
    setForm({ ...form, title: '', body: '' });
    notice.show(
      status === 'draft' ? 'Saved as draft' : 'Scheduled. It goes out through the notify queue.',
    );
  };
  return (
    <>
      <PageHeader title="Notifications" description="Push, SMS and WhatsApp campaigns." />
      {notice.node}
      <Card title="Compose">
        <div className="grid gap-g3 md:grid-cols-2">
          <Field label="Title">
            <input
              className={inputClass}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Rainy day? We tow."
            />
          </Field>
          <div className="grid grid-cols-2 gap-g3">
            <Field label="Channel">
              <select
                className={inputClass}
                value={form.channel}
                onChange={(e) =>
                  setForm({ ...form, channel: e.target.value as CampaignRow['channel'] })
                }
              >
                <option value="push">Push</option>
                <option value="sms">SMS</option>
                <option value="whatsapp">WhatsApp</option>
              </select>
            </Field>
            <Field label="Audience">
              <select
                className={inputClass}
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}
              >
                {AUDIENCES.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Message" hint={`${form.body.length}/160`}>
            <textarea
              className={`${inputClass} h-24 py-g3`}
              maxLength={160}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
            />
          </Field>
        </div>
        <div className="flex gap-g2">
          <Button onClick={() => submit('scheduled')}>Schedule</Button>
          <Button variant="secondary" onClick={() => submit('draft')}>
            Save draft
          </Button>
        </div>
      </Card>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(c) => c.id}
        search={(c) => c.title}
        exportName="campaigns"
      />
    </>
  );
}
