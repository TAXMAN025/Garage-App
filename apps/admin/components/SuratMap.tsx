'use client';

import type { GeoPoint } from '@garage/shared-types';
import { useState } from 'react';

/**
 * Lightweight SVG map of Surat (lat/lng → x/y, no tiles). Stands in for Google Maps until
 * GOOGLE_MAPS_API_KEY is configured; same props shape so it can be swapped.
 */
const BOX = { minLat: 21.11, maxLat: 21.25, minLng: 72.75, maxLng: 72.91 };
const W = 640;
const H = 520;

const toXY = (p: GeoPoint) => ({
  x: ((p.lng - BOX.minLng) / (BOX.maxLng - BOX.minLng)) * W,
  y: ((BOX.maxLat - p.lat) / (BOX.maxLat - BOX.minLat)) * H,
});
const toGeo = (x: number, y: number): GeoPoint => ({
  lat: +(BOX.maxLat - (y / H) * (BOX.maxLat - BOX.minLat)).toFixed(5),
  lng: +(BOX.minLng + (x / W) * (BOX.maxLng - BOX.minLng)).toFixed(5),
});

export interface MapMarker {
  id: string;
  point: GeoPoint;
  kind: 'mechanic' | 'job' | 'sos';
  label: string;
}

export interface MapPolygon {
  id: string;
  points: GeoPoint[];
  label: string;
  active?: boolean;
}

interface Props {
  markers?: MapMarker[];
  polygons?: MapPolygon[];
  /** When set, clicks add vertices to a new polygon. */
  drawing?: GeoPoint[];
  onDraw?: (points: GeoPoint[]) => void;
  height?: number;
}

const markerClass: Record<MapMarker['kind'], string> = {
  mechanic: 'fill-blue-900 stroke-white',
  job: 'fill-blue-600 stroke-white',
  sos: 'fill-danger stroke-white',
};

/** Tapi river, roughly, so the city reads as Surat. */
const RIVER: GeoPoint[] = [
  { lat: 21.25, lng: 72.79 },
  { lat: 21.23, lng: 72.8 },
  { lat: 21.215, lng: 72.79 },
  { lat: 21.205, lng: 72.805 },
  { lat: 21.2, lng: 72.825 },
  { lat: 21.19, lng: 72.83 },
  { lat: 21.175, lng: 72.815 },
  { lat: 21.16, lng: 72.79 },
  { lat: 21.15, lng: 72.75 },
];

export function SuratMap({ markers = [], polygons = [], drawing, onDraw, height = 420 }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const path = (pts: GeoPoint[]) => pts.map((p) => `${toXY(p).x},${toXY(p).y}`).join(' ');

  return (
    <div
      className="relative overflow-hidden rounded-md border border-border bg-bgTint"
      style={{ height }}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className={`h-full w-full ${onDraw ? 'cursor-crosshair' : ''}`}
        role="img"
        aria-label="Map of Surat"
        onClick={(e) => {
          if (!onDraw || !drawing) return;
          const svg = e.currentTarget;
          const pt = svg.createSVGPoint();
          pt.x = e.clientX;
          pt.y = e.clientY;
          const m = svg.getScreenCTM();
          if (!m) return;
          const { x, y } = pt.matrixTransform(m.inverse());
          onDraw([...drawing, toGeo(x, y)]);
        }}
      >
        {Array.from({ length: 9 }, (_, i) => (
          <line
            key={`v${i}`}
            x1={(i * W) / 8}
            y1={0}
            x2={(i * W) / 8}
            y2={H}
            className="stroke-border"
            strokeWidth={1}
          />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <line
            key={`h${i}`}
            x1={0}
            y1={(i * H) / 7}
            x2={W}
            y2={(i * H) / 7}
            className="stroke-border"
            strokeWidth={1}
          />
        ))}
        <polyline
          points={path(RIVER)}
          className="fill-none stroke-blue-300"
          strokeWidth={14}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {polygons.map((p) => (
          <g key={p.id}>
            <polygon
              points={path(p.points)}
              className={
                p.active === false
                  ? 'fill-gray-500/10 stroke-gray-500'
                  : 'fill-blue-500/15 stroke-blue-600'
              }
              strokeWidth={2}
              strokeDasharray={p.active === false ? '6 4' : undefined}
            />
            {p.points[0] ? (
              <text
                x={toXY(p.points[0]).x + 8}
                y={toXY(p.points[0]).y + 20}
                className="fill-textSecondary text-[13px] font-semibold"
              >
                {p.label}
              </text>
            ) : null}
          </g>
        ))}
        {drawing && drawing.length ? (
          <g>
            <polygon
              points={path(drawing)}
              className="fill-warning/20 stroke-warning"
              strokeWidth={2}
            />
            {drawing.map((p, i) => (
              <circle
                key={i}
                cx={toXY(p).x}
                cy={toXY(p).y}
                r={5}
                className="fill-warning stroke-white"
                strokeWidth={2}
              />
            ))}
          </g>
        ) : null}
        {markers.map((m) => {
          const { x, y } = toXY(m.point);
          return (
            <g key={m.id} onMouseEnter={() => setHover(m.id)} onMouseLeave={() => setHover(null)}>
              <circle
                cx={x}
                cy={y}
                r={m.kind === 'mechanic' ? 6 : 8}
                className={markerClass[m.kind]}
                strokeWidth={2}
              />
              {hover === m.id ? (
                <g>
                  <rect
                    x={x + 10}
                    y={y - 14}
                    width={Math.max(60, m.label.length * 7.2)}
                    height={22}
                    rx={6}
                    className="fill-bgCard stroke-border"
                  />
                  <text x={x + 16} y={y + 1} className="fill-textPrimary text-[12px]">
                    {m.label}
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}
      </svg>
      <div className="absolute bottom-g2 left-g2 flex gap-g3 rounded-sm bg-bgCard/90 px-g3 py-g1 text-caption">
        <span className="flex items-center gap-g1">
          <span className="size-2.5 rounded-full bg-blue-900" />
          Mechanic
        </span>
        <span className="flex items-center gap-g1">
          <span className="size-2.5 rounded-full bg-blue-600" />
          Job
        </span>
        <span className="flex items-center gap-g1">
          <span className="size-2.5 rounded-full bg-danger" />
          SOS
        </span>
      </div>
    </div>
  );
}
