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

// ---------------------------------------------------------------------------------------------------
// Saved addresses
// ---------------------------------------------------------------------------------------------------

export interface AddressRow {
  id: string;
  label: string | null;
  addressLine: string;
  location: LngLat;
}

type RawAddress = {
  id: string;
  label: string | null;
  address_line: string;
  lng: number;
  lat: number;
};
const toAddress = (r: RawAddress): AddressRow => ({
  id: r.id,
  label: r.label,
  addressLine: r.address_line,
  location: { lng: r.lng, lat: r.lat },
});

/** A customer's saved addresses (not deleted), oldest first. */
export const listAddresses = async (
  db: RawSqlClient,
  customerId: string,
): Promise<AddressRow[]> => {
  const rows = await db.$queryRaw<RawAddress[]>`
    SELECT id, label, address_line, ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat
      FROM saved_addresses
     WHERE customer_id = ${customerId}::uuid AND deleted_at IS NULL
     ORDER BY created_at`;
  return rows.map(toAddress);
};

export const insertAddress = async (
  db: RawSqlClient,
  customerId: string,
  a: { label: string | null; addressLine: string; location: LngLat },
): Promise<AddressRow> => {
  const rows = await db.$queryRaw<RawAddress[]>`
    INSERT INTO saved_addresses (customer_id, label, address_line, location)
    VALUES (${customerId}::uuid, ${a.label}, ${a.addressLine}, ${pointSql(a.location)})
    RETURNING id, label, address_line, ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat`;
  const row = rows[0];
  if (!row) throw new Error('Address insert returned no row');
  return toAddress(row);
};

/** Update the given fields of a customer's own address. Returns null if it doesn't exist or isn't theirs. */
export const updateAddress = async (
  db: RawSqlClient,
  customerId: string,
  id: string,
  patch: { label?: string | null; addressLine?: string; location?: LngLat },
): Promise<AddressRow | null> => {
  const location = patch.location ? pointSql(patch.location) : Prisma.sql`location`;
  const label = patch.label === undefined ? Prisma.sql`label` : Prisma.sql`${patch.label}`;
  const line =
    patch.addressLine === undefined ? Prisma.sql`address_line` : Prisma.sql`${patch.addressLine}`;
  const rows = await db.$queryRaw<RawAddress[]>`
    UPDATE saved_addresses
       SET label = ${label}, address_line = ${line}, location = ${location}, updated_at = now()
     WHERE id = ${id}::uuid AND customer_id = ${customerId}::uuid AND deleted_at IS NULL
    RETURNING id, label, address_line, ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat`;
  return rows[0] ? toAddress(rows[0]) : null;
};

// ---------------------------------------------------------------------------------------------------
// Zones (admin)
// ---------------------------------------------------------------------------------------------------

export interface ZoneRow {
  id: string;
  city: string;
  name: string;
  boundary: GeoJsonMultiPolygon;
  matchRadiusM: number;
  maxRadiusM: number;
  isActive: boolean;
  areaKm2: number;
}

type RawZone = {
  id: string;
  city: string;
  name: string;
  boundary: string;
  match_radius_m: number;
  max_radius_m: number;
  is_active: boolean | null;
  area_km2: number;
};

const toZone = (r: RawZone): ZoneRow => ({
  id: r.id,
  city: r.city,
  name: r.name,
  boundary: JSON.parse(r.boundary) as GeoJsonMultiPolygon,
  matchRadiusM: r.match_radius_m,
  maxRadiusM: r.max_radius_m,
  isActive: r.is_active !== false,
  areaKm2: Number(r.area_km2),
});

const zoneColumns = Prisma.sql`id, city, name, ST_AsGeoJSON(boundary, 6) AS boundary, match_radius_m, max_radius_m,
  is_active, round((ST_Area(boundary) / 1e6)::numeric, 1)::float8 AS area_km2`;

export const listZones = async (db: RawSqlClient): Promise<ZoneRow[]> => {
  const rows = await db.$queryRaw<RawZone[]>`SELECT ${zoneColumns} FROM zones ORDER BY city, name`;
  return rows.map(toZone);
};

export const getZone = async (db: RawSqlClient, id: string): Promise<ZoneRow | null> => {
  const rows = await db.$queryRaw<
    RawZone[]
  >`SELECT ${zoneColumns} FROM zones WHERE id = ${id}::uuid`;
  return rows[0] ? toZone(rows[0]) : null;
};

export const insertZone = async (db: RawSqlClient, zone: Required<ZoneInput>): Promise<ZoneRow> => {
  const rows = await db.$queryRaw<RawZone[]>`
    INSERT INTO zones (city, name, boundary, match_radius_m, max_radius_m, is_active)
    VALUES (${zone.city}, ${zone.name}, ${multiPolygonSql(zone.boundary)}, ${zone.matchRadiusM},
            ${zone.maxRadiusM}, ${zone.isActive})
    RETURNING ${zoneColumns}`;
  if (!rows[0]) throw new Error('Zone insert returned no row');
  return toZone(rows[0]);
};

/** Patch a zone; the boundary is rewritten only when given. Rejects self-intersecting shapes. */
export const updateZone = async (
  db: RawSqlClient,
  id: string,
  patch: Partial<Omit<ZoneInput, 'city'>>,
): Promise<ZoneRow | null> => {
  const boundary = patch.boundary ? multiPolygonSql(patch.boundary) : Prisma.sql`boundary`;
  const keep = (col: string) => Prisma.raw(col);
  const rows = await db.$queryRaw<RawZone[]>`
    UPDATE zones SET
      name = ${patch.name === undefined ? keep('name') : Prisma.sql`${patch.name}`},
      boundary = ${boundary},
      match_radius_m = ${patch.matchRadiusM === undefined ? keep('match_radius_m') : Prisma.sql`${patch.matchRadiusM}`},
      max_radius_m = ${patch.maxRadiusM === undefined ? keep('max_radius_m') : Prisma.sql`${patch.maxRadiusM}`},
      is_active = ${patch.isActive === undefined ? keep('is_active') : Prisma.sql`${patch.isActive}`},
      updated_at = now()
    WHERE id = ${id}::uuid
    RETURNING ${zoneColumns}`;
  return rows[0] ? toZone(rows[0]) : null;
};

/** True when the shape is a valid polygon (no self-intersections). */
export const isValidBoundary = async (
  db: RawSqlClient,
  shape: GeoJsonMultiPolygon,
): Promise<boolean> => {
  const rows = await db.$queryRaw<{ ok: boolean }[]>`
    SELECT ST_IsValid(ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(shape)}), 4326)) AS ok`;
  return rows[0]?.ok === true;
};

/** Pickup and drop points of jobs, keyed by job id. */
export const jobPoints = async (
  db: RawSqlClient,
  ids: string[],
): Promise<Map<string, { pickup: LngLat; drop: LngLat | null }>> => {
  if (!ids.length) return new Map();
  const rows = await db.$queryRaw<
    { id: string; plng: number; plat: number; dlng: number | null; dlat: number | null }[]
  >`
    SELECT id,
           ST_X(pickup_location::geometry) AS plng, ST_Y(pickup_location::geometry) AS plat,
           ST_X(drop_location::geometry) AS dlng, ST_Y(drop_location::geometry) AS dlat
      FROM jobs
     WHERE id = ANY(${ids}::uuid[])`;
  return new Map(
    rows.map((r) => [
      r.id,
      {
        pickup: { lng: r.plng, lat: r.plat },
        drop: r.dlng === null || r.dlat === null ? null : { lng: r.dlng, lat: r.dlat },
      },
    ]),
  );
};

// ---------------------------------------------------------------------------------------------------
// Mechanic location and matching
// ---------------------------------------------------------------------------------------------------

/** Throttled Postgres copy of an online mechanic's position (P2.4 streams it; Redis holds the live one). */
export const setMechanicLocation = async (
  db: RawSqlClient,
  mechanicId: string,
  p: LngLat,
  at = new Date(),
): Promise<void> => {
  await db.$executeRaw`
    UPDATE mechanic_profiles
       SET current_location = ${pointSql(p)}, location_updated_at = ${at}, updated_at = now()
     WHERE user_id = ${mechanicId}::uuid`;
};

/**
 * Throttled Postgres copy of a live position, written only while the mechanic is online.
 * Returns false when they are offline (or not a mechanic), so the caller can drop the fix.
 */
export const persistOnlineLocation = async (
  db: RawSqlClient,
  mechanicId: string,
  p: LngLat,
  at = new Date(),
): Promise<boolean> => {
  const n = await db.$executeRaw`
    UPDATE mechanic_profiles
       SET current_location = ${pointSql(p)}, location_updated_at = ${at}, updated_at = now()
     WHERE user_id = ${mechanicId}::uuid AND is_online`;
  return n === 1;
};

/** The Postgres copy of a mechanic's position (live position is in the location store). */
export const mechanicPosition = async (
  db: RawSqlClient,
  mechanicId: string,
): Promise<{ lat: number; lng: number; at: Date } | null> => {
  const rows = await db.$queryRaw<{ lat: number; lng: number; at: Date }[]>`
    SELECT ST_Y(current_location::geometry) AS lat, ST_X(current_location::geometry) AS lng,
           location_updated_at AS at
      FROM mechanic_profiles
     WHERE user_id = ${mechanicId}::uuid AND current_location IS NOT NULL AND location_updated_at IS NOT NULL`;
  return rows[0] ?? null;
};

/** One point on a job's mechanic path (disputes, ETA audit). */
export const appendJobTrail = async (
  db: RawSqlClient,
  jobId: string,
  p: LngLat,
  at: Date,
): Promise<void> => {
  await db.$executeRaw`
    INSERT INTO job_location_trail (job_id, recorded_at, location)
    VALUES (${jobId}::uuid, ${at}, ${pointSql(p)})
    ON CONFLICT DO NOTHING`;
};

export interface EligibleQuery {
  jobId: string;
  point: LngLat;
  radiusM: number;
  serviceId: string;
  vehicleType: 'two_w' | 'four_w' | 'commercial';
  needsEquipmentId: string | null;
  limit: number;
  /** Positions older than this are treated as offline. */
  freshSeconds?: number;
}

/**
 * Eligible mechanics nearest first (docs/ARCHITECTURE.md "Matching query"): online, KYC approved,
 * subscription active, not on a job, account active, position fresh, within the radius, handles the vehicle type, has
 * every skill the service needs and its equipment, and not already offered this job.
 * Served by the partial GiST index mech_match_gix.
 */
/** Prisma enum keys → the Postgres vehicle_type values ('2W', '4W', 'commercial'). */
const VEHICLE_TYPE_DB = { two_w: '2W', four_w: '4W', commercial: 'commercial' } as const;

export const findEligibleMechanics = async (
  db: RawSqlClient,
  q: EligibleQuery,
): Promise<{ mechanicId: string; distanceM: number }[]> => {
  const at = pointSql(q.point);
  const vehicleType = VEHICLE_TYPE_DB[q.vehicleType];
  const fresh = q.freshSeconds ?? 120;
  const rows = await db.$queryRaw<{ user_id: string; distance_m: number }[]>`
    SELECT m.user_id, round(ST_Distance(m.current_location, ${at}))::int AS distance_m
      FROM mechanic_profiles m
      JOIN users u ON u.id = m.user_id
     WHERE m.is_online AND m.kyc_status = 'approved' AND m.active_job_id IS NULL
       AND m.subscription_active_until > now()
       AND u.status = 'active' AND u.deleted_at IS NULL
       AND m.location_updated_at > now() - make_interval(secs => ${fresh})
       AND ST_DWithin(m.current_location, ${at}, ${q.radiusM})
       AND EXISTS (SELECT 1 FROM mechanic_vehicle_types v
                    WHERE v.mechanic_id = m.user_id AND v.vehicle_type = ${vehicleType}::vehicle_type)
       AND NOT EXISTS (SELECT 1 FROM service_required_skills s
                        WHERE s.service_id = ${q.serviceId}::uuid
                          AND s.skill_id NOT IN (SELECT skill_id FROM mechanic_skills ms WHERE ms.mechanic_id = m.user_id))
       AND (${q.needsEquipmentId}::uuid IS NULL OR EXISTS (
              SELECT 1 FROM mechanic_equipment e
               WHERE e.mechanic_id = m.user_id AND e.equipment_id = ${q.needsEquipmentId}::uuid))
       -- Skip mechanics with an open, rejected or lost offer for this job; an offer that simply
       -- expired (they missed it) can be sent again while the job keeps searching.
       AND NOT EXISTS (SELECT 1 FROM job_offers o
                        WHERE o.job_id = ${q.jobId}::uuid AND o.mechanic_id = m.user_id
                          AND (o.response IS NULL OR o.response <> 'expired'))
     ORDER BY m.current_location <-> ${at}
     LIMIT ${q.limit}`;
  return rows.map((r) => ({ mechanicId: r.user_id, distanceM: r.distance_m }));
};
