'use client';

import type { GeoPoint } from '@garage/shared-types';
import { useState } from 'react';
import { useNotice } from '@/components/Notice';
import { SuratMap } from '@/components/SuratMap';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { zones as initial } from '@/lib/mocks/data';
import type { ZoneRow } from '@/lib/mocks/types';

export default function ZonesPage() {
  const notice = useNotice();
  const [zones, setZones] = useState<ZoneRow[]>(initial);
  const [drawing, setDrawing] = useState<GeoPoint[] | null>(null);
  const [name, setName] = useState('');

  const save = () => {
    if (!drawing || drawing.length < 3)
      return notice.show('Click at least 3 points on the map', 'danger');
    if (!name.trim()) return notice.show('Name the zone', 'danger');
    setZones([
      ...zones,
      {
        id: `zone-${Date.now()}`,
        name: name.trim(),
        city: 'Surat',
        active: false,
        matchRadiusM: 5000,
        maxRadiusM: 15000,
        polygon: drawing,
        onlineMechanics: 0,
      },
    ]);
    setDrawing(null);
    setName('');
    notice.show('Zone saved as inactive. Activate it when prices are set.');
  };

  return (
    <>
      <PageHeader
        title="Zones"
        description="Service areas. Jobs outside every active zone can't be booked."
        actions={drawing ? null : <Button onClick={() => setDrawing([])}>Draw new zone</Button>}
      />
      {notice.node}
      <div className="grid gap-g4 lg:grid-cols-[2fr_1fr]">
        <Card title={drawing ? `Drawing · ${drawing.length} point(s)` : 'Map'}>
          <SuratMap
            height={520}
            polygons={zones.map((z) => ({
              id: z.id,
              points: z.polygon,
              label: z.name,
              active: z.active,
            }))}
            drawing={drawing ?? undefined}
            onDraw={drawing ? setDrawing : undefined}
          />
          {drawing ? (
            <div className="flex flex-wrap items-end gap-g3">
              <Field label="Zone name">
                <input
                  className={inputClass}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Surat North"
                />
              </Field>
              <Button onClick={save}>Save zone</Button>
              <Button
                variant="secondary"
                onClick={() => setDrawing(drawing.slice(0, -1))}
                disabled={!drawing.length}
              >
                Undo point
              </Button>
              <Button variant="ghost" onClick={() => setDrawing(null)}>
                Cancel
              </Button>
            </div>
          ) : (
            <p className="text-caption text-textSecondary">
              Schematic map (no Google Maps key yet). Click “Draw new zone”, then click points to
              outline it.
            </p>
          )}
        </Card>
        <Card title="All zones">
          <ul className="flex flex-col gap-g2">
            {zones.map((z) => (
              <li key={z.id} className="flex flex-col gap-g1 rounded-sm border border-border p-g3">
                <span className="flex items-center justify-between">
                  <span className="text-bodyStrong">{z.name}</span>
                  <StatusPill status={z.active ? 'active' : 'inactive'} />
                </span>
                <span className="text-caption text-textSecondary">
                  Match radius {z.matchRadiusM / 1000} km → max {z.maxRadiusM / 1000} km ·{' '}
                  {z.onlineMechanics} online · {z.polygon.length} points
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="self-start"
                  onClick={() => {
                    setZones(zones.map((x) => (x.id === z.id ? { ...x, active: !x.active } : x)));
                    notice.show(`${z.name} ${z.active ? 'deactivated' : 'activated'}`, 'info');
                  }}
                >
                  {z.active ? 'Deactivate' : 'Activate'}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
