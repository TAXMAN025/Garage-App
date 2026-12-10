'use client';

import type { AdminZone, GeoPoint, GeoJsonMultiPolygon } from '@garage/shared-types';
import { useState } from 'react';
import { LoadState } from '@/components/Loading';
import { useNotice } from '@/components/Notice';
import { SuratMap } from '@/components/SuratMap';
import { Button, Card, Field, inputClass, PageHeader, StatusPill } from '@/components/ui';
import { api, useApi } from '@/lib/api';
import { useSession } from '@/lib/session';

/** Outer ring of the first polygon, as map points (GeoJSON is [lng, lat], closed). */
const toPoints = (b: GeoJsonMultiPolygon): GeoPoint[] =>
  (b.coordinates[0]?.[0] ?? []).slice(0, -1).map(([lng, lat]) => ({ lat, lng }));

/** Clicked points → closed GeoJSON MultiPolygon for PostGIS. */
const toGeoJson = (points: GeoPoint[]): GeoJsonMultiPolygon => {
  const ring = points.map((p) => [p.lng, p.lat] as [number, number]);
  const first = ring[0];
  return { type: 'MultiPolygon', coordinates: [[first ? [...ring, first] : ring]] };
};

export default function ZonesPage() {
  const notice = useNotice();
  const session = useSession();
  const canEdit = session?.role === 'ops' || session?.role === 'super_admin';
  const zones = useApi<AdminZone[]>('/admin/zones');
  const [drawing, setDrawing] = useState<GeoPoint[] | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await fn();
      notice.show(message);
      zones.reload();
      return true;
    } catch (e) {
      notice.show((e as Error).message, 'danger');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!drawing || drawing.length < 3)
      return notice.show('Click at least 3 points on the map', 'danger');
    if (name.trim().length < 2) return notice.show('Name the zone', 'danger');
    const ok = await run(
      () =>
        api('/admin/zones', {
          method: 'POST',
          body: { city: 'Surat', name: name.trim(), boundary: toGeoJson(drawing) },
        }),
      'Zone saved as inactive. Set its prices, then activate it.',
    );
    if (ok) {
      setDrawing(null);
      setName('');
    }
  };

  return (
    <>
      <PageHeader
        title="Zones"
        description="Service areas, stored as PostGIS polygons. Jobs outside every active zone can't be booked."
        actions={
          canEdit && !drawing ? <Button onClick={() => setDrawing([])}>Draw new zone</Button> : null
        }
      />
      {notice.node}
      <LoadState loading={zones.loading} error={zones.error} onRetry={zones.reload} />
      <div className="grid gap-g4 lg:grid-cols-[2fr_1fr]">
        <Card title={drawing ? `Drawing · ${drawing.length} point(s)` : 'Map'}>
          <SuratMap
            height={520}
            polygons={(zones.data ?? []).map((z) => ({
              id: z.id,
              points: toPoints(z.boundary),
              label: z.name,
              active: z.isActive,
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
              <Button onClick={() => void save()} disabled={busy}>
                Save zone
              </Button>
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
            {(zones.data ?? []).map((z) => (
              <li key={z.id} className="flex flex-col gap-g1 rounded-sm border border-border p-g3">
                <span className="flex items-center justify-between">
                  <span className="text-bodyStrong">{z.name}</span>
                  <StatusPill status={z.isActive ? 'active' : 'inactive'} />
                </span>
                <span className="text-caption text-textSecondary">
                  {z.city} · {z.areaKm2} km² · match {z.matchRadiusM / 1000} km → max{' '}
                  {z.maxRadiusM / 1000} km · {toPoints(z.boundary).length} points
                </span>
                {canEdit ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="self-start"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          api(`/admin/zones/${z.id}`, {
                            method: 'PATCH',
                            body: { isActive: !z.isActive },
                          }),
                        `${z.name} ${z.isActive ? 'deactivated' : 'activated'}`,
                      )
                    }
                  >
                    {z.isActive ? 'Deactivate' : 'Activate'}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
