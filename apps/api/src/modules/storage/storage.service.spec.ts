import { FakeClock, testEnv } from '../auth/testing.js';
import { captureRequestOrigin } from './request-origin.js';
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

describe('LocalStorageService link host', () => {
  const run = (
    publicUrl: string,
    origin: string | undefined,
    fn: (s: LocalStorageService) => Promise<string>,
  ) => {
    const storage = new LocalStorageService(
      { ...testEnv(), PUBLIC_API_URL: publicUrl },
      new FakeClock(),
    );
    if (!origin) return fn(storage);
    return new Promise<string>((resolve, reject) => {
      captureRequestOrigin(
        { get: () => origin.replace(/^https?:\/\//, ''), protocol: 'http' } as never,
        {} as never,
        () => void fn(storage).then(resolve, reject),
      );
    });
  };

  it('uses the address the request came in on when PUBLIC_API_URL is empty', async () => {
    const url = await run(
      '',
      'http://192.168.1.50:3000',
      async (s) => (await s.presignUpload('kyc/u1/a.jpg', 'image/jpeg')).url,
    );
    expect(url.startsWith('http://192.168.1.50:3000/v1/storage/local?')).toBe(true);
  });

  it('prefers an explicit PUBLIC_API_URL', async () => {
    const url = await run('https://api.example.test', 'http://192.168.1.50:3000', (s) =>
      s.presignDownload('kyc/u1/a.jpg'),
    );
    expect(url.startsWith('https://api.example.test/v1/storage/local?')).toBe(true);
  });

  it('falls back to localhost outside a request', async () => {
    const url = await run('', undefined, (s) => s.presignDownload('kyc/u1/a.jpg'));
    expect(url.startsWith('http://localhost:')).toBe(true);
  });
});
