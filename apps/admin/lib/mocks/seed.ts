/** Deterministic mock data: same output on server and client (no hydration drift). */
export const MOCK_NOW = new Date('2026-12-10T10:30:00+05:30').getTime();

export const minutesAgo = (m: number) => new Date(MOCK_NOW - m * 60_000).toISOString();
export const daysAgo = (d: number) => minutesAgo(d * 24 * 60);

/** Mulberry32 PRNG. */
export function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(r: () => number, list: readonly T[]): T {
  return list[Math.floor(r() * list.length)] as T;
}

export const int = (r: () => number, min: number, max: number) =>
  Math.floor(min + r() * (max - min + 1));

export const FIRST = [
  'Riya',
  'Arjun',
  'Neha',
  'Imran',
  'Kiran',
  'Bhavesh',
  'Pooja',
  'Rahul',
  'Zainab',
  'Dhruv',
  'Hetal',
  'Sanjay',
  'Asha',
  'Vikram',
  'Meera',
  'Faizan',
  'Komal',
  'Jignesh',
  'Nisha',
  'Parth',
];
export const LAST = [
  'Patel',
  'Shah',
  'Mehta',
  'Desai',
  'Shaikh',
  'Rathod',
  'Joshi',
  'Modi',
  'Vora',
  'Chauhan',
  'Parmar',
  'Solanki',
  'Kapadia',
  'Mistry',
];
export const AREAS = [
  'Adajan',
  'Vesu',
  'Varachha',
  'Athwa',
  'Katargam',
  'Udhna',
  'Piplod',
  'Pal',
  'Citylight',
  'Ghod Dod Road',
  'Althan',
  'Rander',
];
export const ZONES = ['Surat West', 'Surat South', 'Surat East'];

/** Rough Surat bounding box for random points. */
export const SURAT = { minLat: 21.12, maxLat: 21.24, minLng: 72.76, maxLng: 72.9 };
export const point = (r: () => number) => ({
  lat: +(SURAT.minLat + r() * (SURAT.maxLat - SURAT.minLat)).toFixed(5),
  lng: +(SURAT.minLng + r() * (SURAT.maxLng - SURAT.minLng)).toFixed(5),
});

export const phone = (r: () => number) =>
  `+91 9${int(r, 100000000, 999999999)}`.replace(/(\+91 \d{5})(\d{5})/, '$1 $2');
