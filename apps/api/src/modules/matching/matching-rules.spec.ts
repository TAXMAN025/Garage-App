import { estEarning, radiusSteps } from './matching-rules.js';

describe('radiusSteps', () => {
  it('widens 5 → 10 → 15 km for Surat', () =>
    expect(radiusSteps(5000, 15000)).toEqual([5000, 10000, 15000]));
  it('ends exactly at the zone maximum', () =>
    expect(radiusSteps(5000, 12000)).toEqual([5000, 10000, 12000]));
  it('has one step when match = max', () => expect(radiusSteps(8000, 8000)).toEqual([8000]));
});

describe('estEarning', () => {
  it('is visit fee + min labour minus 15% commission, in whole paise', () => {
    expect(
      estEarning({ visitFee: 19900, labourMin: 10000, perKmTotal: 0, commissionPct: 15 }),
    ).toBe(29900 - 4485);
  });
  it('includes towing per-km', () => {
    expect(
      estEarning({ visitFee: 149900, labourMin: 0, perKmTotal: 24500, commissionPct: 15 }),
    ).toBe(174400 - 26160);
  });
  it('rounds the commission to a whole paisa', () => {
    expect(
      Number.isInteger(
        estEarning({ visitFee: 333, labourMin: 0, perKmTotal: 0, commissionPct: 15 }),
      ),
    ).toBe(true);
  });
});
