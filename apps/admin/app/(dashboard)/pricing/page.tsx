'use client';

import { rupees } from '@garage/shared-types';
import { useState } from 'react';
import { useNotice } from '@/components/Notice';
import { Button, Card, inputClass, PageHeader } from '@/components/ui';
import { formatPaise } from '@/lib/format';
import { prices as initial } from '@/lib/mocks/data';
import type { PriceRow } from '@/lib/mocks/types';

const SURCHARGES = [
  { type: 'Night (10 pm – 6 am)', amount: '₹100' },
  { type: 'Highway', amount: '₹150' },
  { type: 'Peak (rain alert)', amount: '+10%' },
  { type: 'Holiday', amount: '₹75' },
];

/** Inline-editable price table. Rupee inputs become integer paise on save. */
export default function PricingPage() {
  const notice = useNotice();
  const [rows, setRows] = useState<PriceRow[]>(initial);
  const [edit, setEdit] = useState<Record<string, string>>({});

  const field = (
    id: string,
    key: 'visitFee' | 'labourMin' | 'labourMax' | 'perKm',
    value: number,
  ) => {
    const k = `${id}.${key}`;
    return (
      <input
        aria-label={`${key} for ${id}`}
        className={`${inputClass} h-9 w-24 text-right tabular-nums`}
        value={edit[k] ?? String(value / 100)}
        onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
      />
    );
  };

  const save = () => {
    const next = rows.map((r) => {
      const out = { ...r };
      for (const key of ['visitFee', 'labourMin', 'labourMax', 'perKm'] as const) {
        const v = edit[`${r.id}.${key}`];
        if (v !== undefined && /^\d+(\.\d{1,2})?$/.test(v)) out[key] = rupees(Number(v));
      }
      return out;
    });
    const bad = next.filter((r) => r.labourMin > r.labourMax);
    if (bad.length)
      return notice.show(
        `Labour min is above max for ${bad[0]!.service} ${bad[0]!.vehicleType}`,
        'danger',
      );
    setRows(next);
    setEdit({});
    notice.show('Prices saved. New bookings use them; open jobs keep their price snapshot.');
  };

  return (
    <>
      <PageHeader
        title="Pricing"
        description="Visit fee + labour range per service and vehicle type, Surat zone."
        actions={
          <Button onClick={save} disabled={!Object.keys(edit).length}>
            Save changes
          </Button>
        }
      />
      {notice.node}
      <div className="overflow-x-auto rounded-md border border-border bg-bgCard">
        <table className="w-full text-left">
          <thead className="bg-bgTint text-label text-textSecondary">
            <tr>
              {[
                'Service',
                'Vehicle',
                'Visit fee ₹',
                'Labour min ₹',
                'Labour max ₹',
                'Per km ₹',
                'Commission',
                'Customer sees',
              ].map((h) => (
                <th key={h} className="whitespace-nowrap px-g4 py-g3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-g4 py-g2 font-semibold">{r.service}</td>
                <td className="px-g4 py-g2">{r.vehicleType}</td>
                <td className="px-g4 py-g2">{field(r.id, 'visitFee', r.visitFee)}</td>
                <td className="px-g4 py-g2">{field(r.id, 'labourMin', r.labourMin)}</td>
                <td className="px-g4 py-g2">{field(r.id, 'labourMax', r.labourMax)}</td>
                <td className="px-g4 py-g2">{field(r.id, 'perKm', r.perKm)}</td>
                <td className="px-g4 py-g2 tabular-nums">{r.commissionPct}%</td>
                <td className="whitespace-nowrap px-g4 py-g2 tabular-nums text-textSecondary">
                  {formatPaise(r.visitFee + r.labourMin)} – {formatPaise(r.visitFee + r.labourMax)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Card title="Surcharges">
        <div className="grid gap-g2 sm:grid-cols-4">
          {SURCHARGES.map((s) => (
            <div key={s.type} className="rounded-sm border border-border p-g3">
              <div className="text-caption text-textSecondary">{s.type}</div>
              <div className="text-h3">{s.amount}</div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
