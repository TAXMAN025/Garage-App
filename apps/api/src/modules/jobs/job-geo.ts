/** Pure distance and ETA helpers for live tracking (no I/O). */

export interface Point {
  lat: number;
  lng: number;
}

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversineM(a: Point, b: Point): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** City roads are longer than the straight line; Surat traffic averages ~20 km/h. */
export const ROAD_FACTOR = 1.3;
export const CITY_SPEED_KMH = 20;

/** Minutes to cover a straight-line distance by road (at least 1 while not there yet). */
export function etaMinutes(straightM: number): number {
  if (straightM <= 50) return 0;
  const roadKm = (straightM * ROAD_FACTOR) / 1000;
  return Math.max(1, Math.round((roadKm / CITY_SPEED_KMH) * 60));
}

/** How close the mechanic must be to the pickup to mark Arrived (docs/ARCHITECTURE.md: ~200 m). */
export const ARRIVE_RADIUS_M = 200;
