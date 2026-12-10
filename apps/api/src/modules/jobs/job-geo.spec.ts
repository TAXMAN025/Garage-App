import { ARRIVE_RADIUS_M, etaMinutes, haversineM } from './job-geo.js';
import { checkStartOtp, startOtpFor } from './start-otp.js';

const ADAJAN = { lat: 21.1959, lng: 72.7933 };

describe('job geo helpers', () => {
  it('measures great-circle distance in metres', () => {
    expect(haversineM(ADAJAN, ADAJAN)).toBe(0);
    // 0.01° of latitude ≈ 1.11 km anywhere.
    expect(haversineM(ADAJAN, { lat: ADAJAN.lat + 0.01, lng: ADAJAN.lng })).toBeCloseTo(1112, -1);
    // Adajan → Surat railway station is ~5 km.
    expect(haversineM(ADAJAN, { lat: 21.2049, lng: 72.8411 }) / 1000).toBeCloseTo(5.06, 1);
  });

  it('turns straight-line metres into road minutes at city speed', () => {
    expect(etaMinutes(0)).toBe(0);
    expect(etaMinutes(50)).toBe(0);
    expect(etaMinutes(100)).toBe(1); // never "0 min" while not there
    expect(etaMinutes(1000)).toBe(4); // 1.3 km at 20 km/h
    expect(etaMinutes(5000)).toBe(20);
    expect(ARRIVE_RADIUS_M).toBe(200);
  });
});

describe('job start code', () => {
  const secret = 'x'.repeat(32);
  it('is 4 digits, stable per job and different across jobs', () => {
    const a = startOtpFor(secret, '0190a000-0000-7000-8000-000000000001');
    expect(a).toMatch(/^\d{4}$/);
    expect(startOtpFor(secret, '0190a000-0000-7000-8000-000000000001')).toBe(a);
    const codes = new Set(
      Array.from({ length: 50 }, (_, i) =>
        startOtpFor(secret, `0190a000-0000-7000-8000-${String(i).padStart(12, '0')}`),
      ),
    );
    expect(codes.size).toBeGreaterThan(40);
    expect(startOtpFor('y'.repeat(32), '0190a000-0000-7000-8000-000000000001')).not.toBe(a);
  });

  it('checks a typed code', () => {
    const id = '0190a000-0000-7000-8000-000000000002';
    const code = startOtpFor(secret, id);
    expect(checkStartOtp(secret, id, code)).toBe(true);
    expect(checkStartOtp(secret, id, code === '0000' ? '0001' : '0000')).toBe(false);
    expect(checkStartOtp(secret, id, '')).toBe(false);
    expect(checkStartOtp(secret, id, `${code}9`)).toBe(false);
  });
});
