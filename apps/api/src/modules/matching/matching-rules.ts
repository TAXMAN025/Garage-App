/** Pure matching rules (no I/O). */

/** Offers per round: the nearest few, so the job goes to someone close quickly. */
export const OFFER_BATCH = 5;
export const RADIUS_STEP_M = 5000;

/**
 * Search radii for a zone: start at match_radius_m, widen by 5 km, end at max_radius_m
 * (Surat: 5 → 10 → 15 km).
 */
export function radiusSteps(
  matchRadiusM: number,
  maxRadiusM: number,
  stepM = RADIUS_STEP_M,
): number[] {
  const steps: number[] = [];
  for (let r = matchRadiusM; r < maxRadiusM; r += stepM) steps.push(r);
  steps.push(maxRadiusM);
  return steps;
}

/** What the mechanic earns at least, shown on the offer: (visit fee + min labour + per-km) minus commission. */
export function estEarning(s: {
  visitFee: number;
  labourMin: number;
  perKmTotal: number;
  commissionPct: number;
}): number {
  const base = s.visitFee + s.labourMin + s.perKmTotal;
  return base - Math.round((base * s.commissionPct) / 100);
}
