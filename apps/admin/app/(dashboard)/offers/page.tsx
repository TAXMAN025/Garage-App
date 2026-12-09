'use client';

import { rupees } from '@garage/shared-types';
import { useState } from 'react';
import { type Column, DataTable } from '@/components/DataTable';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { formatDate, formatPaise } from '@/lib/format';
import { offers as initial } from '@/lib/mocks/data';
import { daysAgo } from '@/lib/mocks/seed';
import type { OfferRow } from '@/lib/mocks/types';

const columns: Column<OfferRow>[] = [
  {
    key: 'code',
    header: 'Code',
    render: (o) => <span className="font-mono font-semibold">{o.code}</span>,
    value: (o) => o.code,
  },
  { key: 'title', header: 'Offer', render: (o) => o.title, value: (o) => o.title },
  {
    key: 'value',
    header: 'Discount',
    render: (o) =>
      o.type === 'flat'
        ? formatPaise(o.value)
        : `${o.value}%${o.maxDiscount ? ` up to ${formatPaise(o.maxDiscount)}` : ''}`,
  },
  {
    key: 'uses',
    header: 'Used',
    render: (o) => `${o.uses}${o.limit ? ` / ${o.limit}` : ''}`,
    value: (o) => o.uses,
    align: 'right',
  },
  {
    key: 'until',
    header: 'Valid until',
    render: (o) => formatDate(o.validUntil),
    value: (o) => o.validUntil,
  },
  {
    key: 'status',
    header: 'Status',
    render: (o) => <StatusPill status={o.active ? 'active' : 'inactive'} />,
    value: (o) => (o.active ? 1 : 0),
  },
];

export default function OffersPage() {
  const notice = useNotice();
  const [rows, setRows] = useState(initial);
  const [form, setForm] = useState({
    code: '',
    title: '',
    type: 'flat' as OfferRow['type'],
    value: '',
  });

  const create = () => {
    const code = form.code.trim().toUpperCase();
    const value = Number(form.value);
    if (!/^[A-Z0-9]{4,12}$/.test(code))
      return notice.show('Code: 4–12 letters or digits', 'danger');
    if (rows.some((o) => o.code === code)) return notice.show('That code already exists', 'danger');
    if (!value || value <= 0 || (form.type === 'percent' && value > 100))
      return notice.show('Enter a valid discount', 'danger');
    setRows([
      {
        id: `of-${Date.now()}`,
        code,
        title: form.title || code,
        type: form.type,
        value: form.type === 'flat' ? rupees(value) : value,
        maxDiscount: null,
        uses: 0,
        limit: null,
        active: true,
        validUntil: daysAgo(-30),
      },
      ...rows,
    ]);
    setForm({ code: '', title: '', type: 'flat', value: '' });
    notice.show(`${code} created. Coupon cost is booked to the ledger as coupon_cost.`);
  };

  return (
    <>
      <PageHeader title="Offers" description="Coupons and promotions." />
      {notice.node}
      <Card title="New offer">
        <div className="flex flex-wrap items-end gap-g3">
          <Field label="Code">
            <input
              className={inputClass}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder="WINTER50"
            />
          </Field>
          <Field label="Title">
            <input
              className={inputClass}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="₹50 off any job"
            />
          </Field>
          <Field label="Type">
            <select
              className={inputClass}
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as OfferRow['type'] })}
            >
              <option value="flat">Flat ₹</option>
              <option value="percent">Percent %</option>
            </select>
          </Field>
          <Field label={form.type === 'flat' ? 'Amount ₹' : 'Percent'}>
            <input
              className={`${inputClass} w-28`}
              inputMode="decimal"
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
            />
          </Field>
          <Button onClick={create}>Create</Button>
        </div>
      </Card>
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(o) => o.id}
        search={(o) => `${o.code} ${o.title}`}
        exportName="offers"
      />
    </>
  );
}
