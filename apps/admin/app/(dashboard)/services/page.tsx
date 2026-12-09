'use client';

import { useState } from 'react';
import { useNotice } from '@/components/Notice';
import { Card, PageHeader, StatusPill } from '@/components/ui';
import { formatPaise } from '@/lib/format';
import { prices, SERVICES } from '@/lib/mocks/data';

const META: Record<string, { skills: string; equipment: string; questions: number }> = {
  tyre_puncture: { skills: 'Tyre repair', equipment: 'Air compressor (optional)', questions: 2 },
  battery_jumpstart: { skills: 'Battery', equipment: 'Jumpstarter', questions: 1 },
  towing: { skills: 'Towing', equipment: 'Tow truck or flatbed', questions: 1 },
  fuel_delivery: { skills: 'Fuel delivery', equipment: 'Fuel can', questions: 1 },
  general_breakdown: { skills: 'Engine diagnosis', equipment: '—', questions: 1 },
};

export default function ServicesPage() {
  const notice = useNotice();
  const [active, setActive] = useState<Record<string, boolean>>(
    Object.fromEntries(SERVICES.map((s) => [s.code, true])),
  );
  return (
    <>
      <PageHeader
        title="Services"
        description="The 5 MVP services, what a mechanic needs to take them, and the 2W starting price."
      />
      {notice.node}
      <div className="grid gap-g3 md:grid-cols-2 xl:grid-cols-3">
        {SERVICES.map((s) => {
          const from = prices.find((p) => p.service === s.name && p.vehicleType === '2W')!;
          const on = active[s.code];
          return (
            <Card
              key={s.code}
              title={s.name}
              action={<StatusPill status={on ? 'active' : 'inactive'} />}
            >
              <span className="text-h2 tabular-nums">
                from {formatPaise(from.visitFee + from.labourMin)}
              </span>
              <span className="text-caption text-textSecondary">Skill: {META[s.code]!.skills}</span>
              <span className="text-caption text-textSecondary">
                Equipment: {META[s.code]!.equipment}
              </span>
              <span className="text-caption text-textSecondary">
                {META[s.code]!.questions} booking question(s)
              </span>
              <label className="flex items-center gap-g2 text-body">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={on}
                  onChange={() => {
                    setActive({ ...active, [s.code]: !on });
                    notice.show(`${s.name} ${on ? 'hidden from' : 'shown in'} the app`, 'info');
                  }}
                />
                Bookable in the app
              </label>
            </Card>
          );
        })}
      </div>
    </>
  );
}
