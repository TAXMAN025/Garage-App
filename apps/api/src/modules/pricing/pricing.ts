/**
 * Pricing calculator (pure, no I/O). All amounts are integer paise.
 *
 * estimate = visit fee + labour range (+ per-km for towing) + active surcharges.
 * Flat surcharges add the same amount to min and max; percent surcharges apply to each end.
 */

export type SurchargeType = 'night' | 'highway' | 'peak' | 'holiday';

export interface PriceInput {
  visitFee: number;
  labourMin: number;
  labourMax: number;
  perKmFee: number;
  commissionPct: number;
}

export interface SurchargeInput {
  id: string;
  type: SurchargeType;
  /** Flat paise, or null when percent is set. */
  amount: number | null;
  percent: number | null;
  /** "HH:MM" in Surat local time (IST); night window may wrap past midnight. */
  startsAt: string | null;
  endsAt: string | null;
}

export interface EstimateContext {
  /** When the estimate is made. Night windows are checked in IST. */
  at: Date;
  onHighway: boolean;
  /** Towing distance in km (pickup → drop), when the service charges per km. */
  distanceKm: number | null;
}

export interface SurchargeLine {
  id: string;
  type: SurchargeType;
  label: string;
  min: number;
  max: number;
}

export interface EstimateResult {
  visitFee: number;
  labourMin: number;
  labourMax: number;
  distanceKm: number | null;
  perKmTotal: number;
  surcharges: SurchargeLine[];
  totalMin: number;
  totalMax: number;
  commissionPct: number;
}

const IST_OFFSET_MIN = 330; // UTC+5:30, no daylight saving

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Minutes since midnight in IST. */
export const istMinutes = (at: Date): number =>
  (((at.getUTCHours() * 60 + at.getUTCMinutes() + IST_OFFSET_MIN) % 1440) + 1440) % 1440;

/** True when `at` falls in [start, end). Handles windows that cross midnight (22:00 → 06:00). */
export const inWindow = (at: Date, start: string, end: string): boolean => {
  const now = istMinutes(at);
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s === e) return true; // all day
  return s < e ? now >= s && now < e : now >= s || now < e;
};

const applies = (s: SurchargeInput, ctx: EstimateContext): boolean => {
  switch (s.type) {
    case 'night':
      return !!s.startsAt && !!s.endsAt && inWindow(ctx.at, s.startsAt, s.endsAt);
    case 'highway':
      return ctx.onHighway;
    case 'peak':
    case 'holiday':
      return true; // switched on by ops while it applies
  }
};

const LABEL: Record<SurchargeType, string> = {
  night: 'Night charge',
  highway: 'Highway charge',
  peak: 'Peak demand',
  holiday: 'Holiday charge',
};

/** Paise × percent, rounded to the nearest paisa. */
const pct = (paise: number, percent: number): number => Math.round((paise * percent) / 100);

/** Road distance is longer than straight-line; until the Directions API is wired, assume +30%. */
export const ROAD_FACTOR = 1.3;

/** Straight-line km between two points (haversine). */
export const haversineKm = (
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number => {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

/** Billable towing km: road estimate rounded up to whole km. */
export const billableKm = (
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number => Math.ceil(haversineKm(a, b) * ROAD_FACTOR);

export function estimate(
  price: PriceInput,
  surcharges: SurchargeInput[],
  ctx: EstimateContext,
): EstimateResult {
  const perKmTotal =
    ctx.distanceKm !== null && price.perKmFee > 0 ? Math.round(ctx.distanceKm * price.perKmFee) : 0;
  const baseMin = price.visitFee + price.labourMin + perKmTotal;
  const baseMax = price.visitFee + price.labourMax + perKmTotal;

  const lines: SurchargeLine[] = surcharges
    .filter((s) => applies(s, ctx))
    .map((s) => {
      const min = s.amount !== null ? s.amount : pct(baseMin, s.percent ?? 0);
      const max = s.amount !== null ? s.amount : pct(baseMax, s.percent ?? 0);
      return { id: s.id, type: s.type, label: LABEL[s.type], min, max };
    });

  const extraMin = lines.reduce((t, l) => t + l.min, 0);
  const extraMax = lines.reduce((t, l) => t + l.max, 0);
  return {
    visitFee: price.visitFee,
    labourMin: price.labourMin,
    labourMax: price.labourMax,
    distanceKm: ctx.distanceKm,
    perKmTotal,
    surcharges: lines,
    totalMin: baseMin + extraMin,
    totalMax: baseMax + extraMax,
    commissionPct: price.commissionPct,
  };
}
