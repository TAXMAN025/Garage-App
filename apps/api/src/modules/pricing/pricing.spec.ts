import {
  billableKm,
  estimate,
  haversineKm,
  inWindow,
  istMinutes,
  type PriceInput,
  type SurchargeInput,
} from './pricing.js';

const tyre2w: PriceInput = {
  visitFee: 19900,
  labourMin: 10000,
  labourMax: 25000,
  perKmFee: 0,
  commissionPct: 15,
};
const towing4w: PriceInput = {
  visitFee: 149900,
  labourMin: 0,
  labourMax: 50000,
  perKmFee: 3500,
  commissionPct: 15,
};

/** A Date at the given IST wall-clock time. */
const ist = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2026, 11, 10, (h ?? 0) - 5, (m ?? 0) - 30));
};

const night: SurchargeInput = {
  id: 'n',
  type: 'night',
  amount: 10000,
  percent: null,
  startsAt: '22:00',
  endsAt: '06:00',
};
const highway: SurchargeInput = {
  id: 'h',
  type: 'highway',
  amount: 15000,
  percent: null,
  startsAt: null,
  endsAt: null,
};
const peak: SurchargeInput = {
  id: 'p',
  type: 'peak',
  amount: null,
  percent: 10,
  startsAt: null,
  endsAt: null,
};
const day = { onHighway: false, distanceKm: null };

describe('night window across midnight (IST)', () => {
  it('converts UTC to IST minutes', () => {
    expect(istMinutes(ist('00:00'))).toBe(0);
    expect(istMinutes(ist('23:59'))).toBe(23 * 60 + 59);
    expect(istMinutes(new Date(Date.UTC(2026, 0, 1, 18, 30)))).toBe(0); // 18:30 UTC = midnight IST
  });

  it.each([
    ['21:59', false],
    ['22:00', true],
    ['23:30', true],
    ['00:00', true],
    ['05:59', true],
    ['06:00', false],
    ['12:00', false],
  ])('at %s IST night applies: %s', (time, expected) => {
    expect(inWindow(ist(time), '22:00', '06:00')).toBe(expected);
  });

  it('handles a same-day window', () => {
    expect(inWindow(ist('18:00'), '17:00', '20:00')).toBe(true);
    expect(inWindow(ist('20:00'), '17:00', '20:00')).toBe(false);
  });

  it('adds the night charge only inside the window', () => {
    expect(estimate(tyre2w, [night], { ...day, at: ist('14:00') })).toMatchObject({
      totalMin: 29900,
      totalMax: 44900,
      surcharges: [],
    });
    const r = estimate(tyre2w, [night], { ...day, at: ist('23:15') });
    expect(r.surcharges).toEqual([
      { id: 'n', type: 'night', label: 'Night charge', min: 10000, max: 10000 },
    ]);
    expect(r).toMatchObject({ totalMin: 39900, totalMax: 54900 });
  });
});

describe('highway surcharge', () => {
  it('applies only when the customer is on a highway', () => {
    expect(estimate(tyre2w, [highway], { ...day, at: ist('12:00') }).totalMin).toBe(29900);
    expect(
      estimate(tyre2w, [highway], { ...day, onHighway: true, at: ist('12:00') }).totalMin,
    ).toBe(44900);
  });

  it('stacks with night', () => {
    const r = estimate(tyre2w, [night, highway], {
      onHighway: true,
      distanceKm: null,
      at: ist('02:00'),
    });
    expect(r.surcharges.map((s) => s.type)).toEqual(['night', 'highway']);
    expect(r.totalMin).toBe(29900 + 10000 + 15000);
  });
});

describe('per-km towing', () => {
  it('charges per billable km on top of the visit fee and labour', () => {
    const r = estimate(towing4w, [], { onHighway: false, distanceKm: 12, at: ist('12:00') });
    expect(r.perKmTotal).toBe(12 * 3500);
    expect(r).toMatchObject({ totalMin: 149900 + 42000, totalMax: 149900 + 50000 + 42000 });
  });

  it('ignores distance for services without a per-km fee', () => {
    expect(
      estimate(tyre2w, [], { onHighway: false, distanceKm: 12, at: ist('12:00') }).perKmTotal,
    ).toBe(0);
  });

  it('rounds the road distance up to whole km', () => {
    const adajan = { lat: 21.1959, lng: 72.7933 };
    const varachha = { lat: 21.2049, lng: 72.8411 };
    const straight = haversineKm(adajan, varachha);
    expect(straight).toBeGreaterThan(4.9);
    expect(straight).toBeLessThan(5.2);
    expect(billableKm(adajan, varachha)).toBe(Math.ceil(straight * 1.3));
    expect(billableKm(adajan, adajan)).toBe(0);
  });
});

describe('percent surcharges and money', () => {
  it('applies a percent to each end of the range, in whole paise', () => {
    const r = estimate(tyre2w, [peak], { ...day, at: ist('12:00') });
    expect(r.surcharges[0]).toMatchObject({ min: 2990, max: 4490 });
    expect(r).toMatchObject({ totalMin: 32890, totalMax: 49390 });
  });

  it('keeps every amount an integer', () => {
    const odd: PriceInput = {
      visitFee: 19999,
      labourMin: 333,
      labourMax: 777,
      perKmFee: 1234,
      commissionPct: 15,
    };
    const r = estimate(odd, [{ ...peak, percent: 7.5 }, night], {
      onHighway: true,
      distanceKm: 3,
      at: ist('23:00'),
    });
    for (const v of [
      r.totalMin,
      r.totalMax,
      r.perKmTotal,
      ...r.surcharges.flatMap((s) => [s.min, s.max]),
    ]) {
      expect(Number.isInteger(v)).toBe(true);
    }
    expect(r.totalMax).toBeGreaterThanOrEqual(r.totalMin);
  });
});
