import { FakeClock, testEnv } from '../auth/testing.js';
import { LocalStorageService } from './storage.service.js';

const setup = () => {
  const clock = new FakeClock();
  return { clock, storage: new LocalStorageService(testEnv(), clock) };
};

const parse = (url: string) => {
  const q = new URL(url).searchParams;
  return {
    key: q.get('key') ?? '',
    exp: Number(q.get('exp')),
    sig: q.get('sig') ?? '',
    ct: q.get('ct') ?? '',
  };
};

describe('LocalStorageService signed URLs', () => {
  it('signs an upload URL bound to key, method and content type', async () => {
    const { storage } = setup();
    const up = await storage.presignUpload('kyc/u1/aadhaar-x.jpg', 'image/jpeg');
    const { key, exp, sig, ct } = parse(up.url);
    expect(up.headers).toEqual({ 'Content-Type': 'image/jpeg' });
    expect(storage.verify('PUT', key, exp, sig, ct)).toBe(true);
    expect(storage.verify('PUT', 'kyc/u2/aadhaar-x.jpg', exp, sig, ct)).toBe(false); // other key
    expect(storage.verify('GET', key, exp, sig)).toBe(false); // other method
    expect(storage.verify('PUT', key, exp, sig, 'image/png')).toBe(false); // other type
    expect(storage.verify('PUT', key, exp + 60, sig, ct)).toBe(false); // extended expiry
  });

  it('expires links', async () => {
    const { storage, clock } = setup();
    const { key, exp, sig } = parse(await storage.presignDownload('kyc/u1/selfie.jpg'));
    expect(storage.verify('GET', key, exp, sig)).toBe(true);
    clock.advance(6 * 60_000);
    expect(storage.verify('GET', key, exp, sig)).toBe(false);
  });

  it('refuses keys that escape the storage folder', () => {
    const { storage } = setup();
    expect(() => storage.pathFor('../etc/passwd')).toThrow(/Invalid storage key/);
    expect(() => storage.pathFor('kyc/../../secret')).toThrow(/Invalid storage key/);
    expect(storage.pathFor('kyc/u1/a.jpg')).toMatch(/\.storage-test\/kyc\/u1\/a\.jpg$/);
  });
});
