'use client';

import type { AdminPrice, AdminSurcharge, AdminZone, SurchargeType } from '@garage/shared-types';
import { rupees } from '@garage/shared-types';
import { useState } from 'react';
import { LoadState } from '@/components/Loading';
import { useNotice } from '@/components/Notice';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { formatPaise } from '@/lib/format';

type Key = 'visitFee' | 'labourMin' | 'labourMax' | 'perKmFee';
const RUPEES = /^\d+(\.\d{1,2})?$/;
const TYPE_LABEL: Record<SurchargeType, string> = {
  night: 'Night',
  highway: 'Highway',
  peak: 'Peak',
  holiday: 'Holiday',
};

function Surcharges({ zoneId }: { zoneId: string }) {
  const list = useApi<AdminSurcharge[]>('/admin/surcharges');
  const notice = useNotice();
  const [form, setForm] = useState({
    type: 'night' as SurchargeType,
    mode: 'flat' as 'flat' | 'percent',
    value: '',
    startsAt: '22:00',
    endsAt: '06:00',
  });
  const rows = (list.data ?? []).filter((s) => s.zoneId === null || s.zoneId === zoneId);

  const run = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      notice.show(message);
      list.reload();
    } catch (e) {
      notice.show((e as Error).message, 'danger');
    }
  };

  const add = () => {
    if (!RUPEES.test(form.value))
      return notice.show(
        form.mode === 'flat' ? 'Enter an amount in rupees' : 'Enter a percent',
        'danger',
      );
    const v = Number(form.value);
    return run(
      () =>
        api('/admin/surcharges', {
          method: 'POST',
          body: {
            zoneId,
            type: form.type,
            amount: form.mode === 'flat' ? rupees(v) : null,
            percent: form.mode === 'percent' ? v : null,
            startsAt: form.type === 'night' ? form.startsAt : null,
            endsAt: form.type === 'night' ? form.endsAt : null,
          },
        }),
      `${TYPE_LABEL[form.type]} surcharge added`,
    );
  };

  return (
    <Card title="Surcharges">
      {notice.node}
      <LoadState loading={list.loading} error={list.error} onRetry={list.reload} />
      <div className="grid gap-g2 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((s) => (
          <div
            key={s.id}
            className="flex flex-col gap-g1 rounded-sm border border-border p-g3"
            data-testid={`surcharge-${s.type}`}
          >
            <span className="flex items-center justify-between text-caption text-textSecondary">
              {TYPE_LABEL[s.type]}
              {s.startsAt ? ` (${s.startsAt} – ${s.endsAt})` : ''}
              <StatusPill status={s.isActive ? 'active' : 'inactive'} />
            </span>
            <span className="text-h3 tabular-nums">
              {s.amount !== null ? formatPaise(s.amount) : `+${s.percent}%`}
            </span>
            <span className="flex gap-g2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  void run(
                    () =>
                      api(`/admin/surcharges/${s.id}`, {
                        method: 'PATCH',
                        body: { isActive: !s.isActive },
                      }),
                    'Surcharge updated',
                  )
                }
              >
                {s.isActive ? 'Pause' : 'Resume'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  void run(
                    () => api(`/admin/surcharges/${s.id}`, { method: 'DELETE' }),
                    'Surcharge removed',
                  )
                }
              >
                Remove
              </Button>
            </span>
          </div>
        ))}
        {list.data && rows.length === 0 ? (
          <p className="text-textSecondary">No surcharges yet.</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-end gap-g3 border-t border-border pt-g4">
        <Field label="Type">
          <select
            className={inputClass}
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as SurchargeType })}
          >
            {(Object.keys(TYPE_LABEL) as SurchargeType[]).map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kind">
          <select
            className={inputClass}
            value={form.mode}
            onChange={(e) => setForm({ ...form, mode: e.target.value as 'flat' | 'percent' })}
          >
            <option value="flat">Flat ₹</option>
            <option value="percent">Percent %</option>
          </select>
        </Field>
        <Field label={form.mode === 'flat' ? 'Amount ₹' : 'Percent'}>
          <input
            className={`${inputClass} w-28 tabular-nums`}
            aria-label="Surcharge value"
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
          />
        </Field>
        {form.type === 'night' ? (
          <>
            <Field label="From">
              <input
                type="time"
                className={inputClass}
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              />
            </Field>
            <Field label="To">
              <input
                type="time"
                className={inputClass}
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
              />
            </Field>
          </>
        ) : null}
        <Button variant="secondary" onClick={() => void add()}>
          Add surcharge
        </Button>
      </div>
    </Card>
  );
}

function PriceTable({ zone }: { zone: AdminZone }) {
  const notice = useNotice();
  const prices = useApi<AdminPrice[]>(`/admin/prices?zoneId=${zone.id}`);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const rows = prices.data ?? [];

  const field = (r: AdminPrice, key: Key) => {
    const k = `${r.id}.${key}`;
    const v = edit[k] ?? String(r[key] / 100);
    return (
      <input
        aria-label={`${key} for ${r.serviceName} ${r.vehicleType}`}
        className={`${inputClass} h-9 w-24 text-right tabular-nums ${RUPEES.test(v) ? '' : 'border-danger'}`}
        value={v}
        onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
      />
    );
  };

  const save = async () => {
    const changed = rows.filter((r) =>
      (['visitFee', 'labourMin', 'labourMax', 'perKmFee'] as Key[]).some(
        (k) => edit[`${r.id}.${k}`] !== undefined,
      ),
    );
    const body = [];
    for (const r of changed) {
      const value = (k: Key) => {
        const raw = edit[`${r.id}.${k}`];
        if (raw === undefined) return r[k];
        if (!RUPEES.test(raw)) throw new Error(`Check ${k} for ${r.serviceName} ${r.vehicleType}`);
        return rupees(Number(raw)); // integer paise
      };
      const next = {
        visitFee: value('visitFee'),
        labourMin: value('labourMin'),
        labourMax: value('labourMax'),
        perKmFee: value('perKmFee'),
      };
      if (next.labourMin > next.labourMax)
        throw new Error(`Labour min is above max for ${r.serviceName} ${r.vehicleType}`);
      body.push({
        serviceId: r.serviceId,
        zoneId: r.zoneId,
        vehicleType: r.vehicleType,
        commissionPct: r.commissionPct,
        ...next,
      });
    }
    setSaving(true);
    try {
      const updated = await api<AdminPrice[]>('/admin/prices', { method: 'PUT', body });
      prices.setData(updated);
      setEdit({});
      notice.show(
        `${body.length} price(s) saved. New bookings use them; open jobs keep their price snapshot.`,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Pricing"
        description={`Visit fee + labour range per service and vehicle type · ${zone.name}`}
        actions={
          <Button
            onClick={() => save().catch((e: Error) => notice.show(e.message, 'danger'))}
            disabled={saving || !Object.keys(edit).length}
          >
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        }
      />
      {notice.node}
      <LoadState loading={prices.loading} error={prices.error} onRetry={prices.reload} />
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
                <td className="px-g4 py-g2 font-semibold">{r.serviceName}</td>
                <td className="px-g4 py-g2">{r.vehicleType}</td>
                <td className="px-g4 py-g2">{field(r, 'visitFee')}</td>
                <td className="px-g4 py-g2">{field(r, 'labourMin')}</td>
                <td className="px-g4 py-g2">{field(r, 'labourMax')}</td>
                <td className="px-g4 py-g2">{field(r, 'perKmFee')}</td>
                <td className="px-g4 py-g2 tabular-nums">{r.commissionPct}%</td>
                <td className="whitespace-nowrap px-g4 py-g2 tabular-nums text-textSecondary">
                  {formatPaise(r.visitFee + r.labourMin)} – {formatPaise(r.visitFee + r.labourMax)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Prices per zone (rupee inputs saved as integer paise) and surcharges. */
export default function PricingPage() {
  const zones = useApi<AdminZone[]>('/admin/zones');
  const [zoneId, setZoneId] = useState<string | null>(null);
  const zone = zones.data?.find((z) => z.id === zoneId) ?? zones.data?.[0];

  if (!zone)
    return (
      <LoadState
        loading={zones.loading}
        error={zones.error ?? (zones.data ? 'No zones yet. Draw one first.' : null)}
        onRetry={zones.reload}
      />
    );

  return (
    <>
      {zones.data && zones.data.length > 1 ? (
        <Field label="Zone">
          <select
            className={`${inputClass} max-w-xs`}
            value={zone.id}
            onChange={(e) => setZoneId(e.target.value)}
          >
            {zones.data.map((z) => (
              <option key={z.id} value={z.id}>
                {z.city} · {z.name}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <PriceTable key={zone.id} zone={zone} />
      <Surcharges zoneId={zone.id} />
    </>
  );
}
