import { Prisma } from '../generated/prisma/client.js';

/**
 * The only place that reads or writes PostGIS geography columns (CLAUDE.md hard rule).
 * Prisma declares them Unsupported(...), so every query here is tagged-template $queryRaw / $executeRaw:
 * values are always bound parameters, never string-concatenated.
 */

/** Anything that can run raw SQL: the PrismaClient or a transaction client. */
export type RawSqlClient = Pick<Prisma.TransactionClient, '$queryRaw' | '$executeRaw'>;

export interface LngLat {
  lng: number;
  lat: number;
}

/** GeoJSON MultiPolygon: polygons → rings → [lng, lat] positions. Rings must be closed. */
export interface GeoJsonMultiPolygon {
  type: 'MultiPolygon';
  coordinates: [number, number][][][];
}

const assertLngLat = ({ lng, lat }: LngLat): void => {
  if (
    !Number.isFinite(lng) ||
    !Number.isFinite(lat) ||
    lng < -180 ||
    lng > 180 ||
    lat < -90 ||
    lat > 90
  ) {
    throw new RangeError(`Invalid coordinates: lng=${lng}, lat=${lat}`);
  }
};

/** SQL fragment for a WGS84 point as geography. Note the PostGIS order: longitude first. */
export const pointSql = (p: LngLat): Prisma.Sql => {
  assertLngLat(p);
  return Prisma.sql`ST_SetSRID(ST_MakePoint(${p.lng}, ${p.lat}), 4326)::geography`;
};

/** SQL fragment for a GeoJSON MultiPolygon as geography. */
export const multiPolygonSql = (shape: GeoJsonMultiPolygon): Prisma.Sql => {
  for (const polygon of shape.coordinates) {
    for (const ring of polygon) {
      if (ring.length < 4) throw new RangeError('A polygon ring needs at least 4 positions');
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (!first || !last || first[0] !== last[0] || first[1] !== last[1]) {
        throw new RangeError('A polygon ring must be closed (first position = last position)');
      }
      for (const [lng, lat] of ring) assertLngLat({ lng, lat });
    }
  }
  return Prisma.sql`ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(shape)}), 4326)::geography`;
};

// ---------------------------------------------------------------------------------------------------
// Zones
// ---------------------------------------------------------------------------------------------------

export interface ZoneInput {
  city: string;
  name: string;
  boundary: GeoJsonMultiPolygon;
  matchRadiusM?: number;
  maxRadiusM?: number;
  isActive?: boolean;
}

/** Insert a zone, or update the boundary and radii of the zone with the same city + name. Returns its id. */
export const upsertZone = async (db: RawSqlClient, zone: ZoneInput): Promise<string> => {
  const match = zone.matchRadiusM ?? 5000;
  const max = zone.maxRadiusM ?? 15000;
  const active = zone.isActive ?? true;
  const updated = await db.$queryRaw<{ id: string }[]>`
    UPDATE zones
       SET boundary = ${multiPolygonSql(zone.boundary)}, match_radius_m = ${match},
           max_radius_m = ${max}, is_active = ${active}, updated_at = now()
     WHERE city = ${zone.city} AND name = ${zone.name}
     RETURNING id`;
  if (updated[0]) return updated[0].id;
  const inserted = await db.$queryRaw<{ id: string }[]>`
    INSERT INTO zones (city, name, boundary, match_radius_m, max_radius_m, is_active)
    VALUES (${zone.city}, ${zone.name}, ${multiPolygonSql(zone.boundary)}, ${match}, ${max}, ${active})
    RETURNING id`;
  const row = inserted[0];
  if (!row) throw new Error(`Zone insert returned no row: ${zone.city} / ${zone.name}`);
  return row.id;
};

export interface ZoneHit {
  id: string;
  matchRadiusM: number;
  maxRadiusM: number;
}

/** The active zone covering a point, if any (booking step 1 in the matching flow). */
export const findZoneForPoint = async (db: RawSqlClient, p: LngLat): Promise<ZoneHit | null> => {
  const rows = await db.$queryRaw<{ id: string; match_radius_m: number; max_radius_m: number }[]>`
    SELECT id, match_radius_m, max_radius_m
      FROM zones
     WHERE is_active AND ST_Covers(boundary, ${pointSql(p)})
     ORDER BY match_radius_m
     LIMIT 1`;
  const row = rows[0];
  return row
    ? { id: row.id, matchRadiusM: row.match_radius_m, maxRadiusM: row.max_radius_m }
    : null;
};

// ---------------------------------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------------------------------

export interface NewJobRow {
  code: string;
  customerId: string;
  vehicleId: string;
  serviceId: string;
  zoneId: string;
  pickup: LngLat;
  pickupAddress?: string | null;
  drop?: LngLat | null;
  dropAddress?: string | null;
  parentJobId?: string | null;
  issueText?: string | null;
  issueAnswers?: unknown;
  estimateMin?: bigint | null;
  estimateMax?: bigint | null;
  priceSnapshot?: unknown;
  isSos?: boolean;
}

/**
 * Insert a job row (status defaults to 'searching' in the database). Call this only from
 * JobStateMachine / booking code, which also writes the first job_status_events row in the same transaction.
 */
export const insertJob = async (db: RawSqlClient, job: NewJobRow): Promise<string> => {
  const drop = job.drop ? pointSql(job.drop) : Prisma.sql`NULL`;
  const json = (v: unknown): Prisma.Sql =>
    v === undefined || v === null ? Prisma.sql`NULL` : Prisma.sql`${JSON.stringify(v)}::jsonb`;
  const rows = await db.$queryRaw<{ id: string }[]>`
    INSERT INTO jobs (code, customer_id, vehicle_id, service_id, zone_id, parent_job_id, issue_text, issue_answers,
                      pickup_location, pickup_address, drop_location, drop_address,
                      estimate_min, estimate_max, price_snapshot, is_sos)
    VALUES (${job.code}, ${job.customerId}::uuid, ${job.vehicleId}::uuid, ${job.serviceId}::uuid, ${job.zoneId}::uuid,
            ${job.parentJobId ?? null}::uuid, ${job.issueText ?? null}, ${json(job.issueAnswers)},
            ${pointSql(job.pickup)}, ${job.pickupAddress ?? null}, ${drop}, ${job.dropAddress ?? null},
            ${job.estimateMin ?? null}, ${job.estimateMax ?? null}, ${json(job.priceSnapshot)}, ${job.isSos ?? false})
    RETURNING id`;
  const row = rows[0];
  if (!row) throw new Error(`Job insert returned no row: ${job.code}`);
  return row.id;
};
