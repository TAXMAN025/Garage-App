import { generateKeyPairSync } from 'node:crypto';
import { decodeJwt } from 'jose';
import { FcmPushSender, LogPushSender } from './push-sender.js';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const creds = {
  projectId: 'garage-test',
  clientEmail: 'push@garage-test.iam.gserviceaccount.com',
  privateKey: pem.replace(/\n/g, '\\n'), // as it sits in .env
};
const msg = { data: { type: 'job_offer', offerId: 'o1' }, ttlSeconds: 45, highPriority: true };

function fakeFetch(sendStatus = 200, sendBody = '{}') {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = vi.fn((url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.includes('oauth2'))
      return Promise.resolve(
        new Response(JSON.stringify({ access_token: 'at-1', expires_in: 3600 })),
      );
    return Promise.resolve(new Response(sendBody, { status: sendStatus }));
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe('FcmPushSender', () => {
  it('signs a service-account JWT, caches the access token and sends a high-priority data message', async () => {
    const f = fakeFetch();
    const s = new FcmPushSender(creds, f.fn, () => Date.UTC(2026, 11, 10));
    expect(await s.send('device-token-1', msg)).toBe('sent');
    expect(await s.send('device-token-2', msg)).toBe('sent');
    const auth = f.calls.filter((c) => c.url.includes('oauth2'));
    expect(auth).toHaveLength(1);
    const assertion = new URLSearchParams(String(auth[0]!.init.body)).get('assertion')!;
    expect(decodeJwt(assertion)).toMatchObject({
      iss: creds.clientEmail,
      aud: 'https://oauth2.googleapis.com/token',
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
    });
    const send = f.calls.find((c) => c.url.includes('messages:send'))!;
    expect(send.url).toBe('https://fcm.googleapis.com/v1/projects/garage-test/messages:send');
    expect((send.init.headers as Record<string, string>).authorization).toBe('Bearer at-1');
    expect(JSON.parse(String(send.init.body))).toEqual({
      message: {
        token: 'device-token-1',
        data: msg.data,
        android: { priority: 'HIGH', ttl: '45s' },
      },
    });
  });

  it('reports unregistered tokens so they can be deleted, and other failures as failed', async () => {
    expect(await new FcmPushSender(creds, fakeFetch(404).fn).send('t', msg)).toBe('invalid_token');
    expect(
      await new FcmPushSender(
        creds,
        fakeFetch(400, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}').fn,
      ).send('t', msg),
    ).toBe('invalid_token');
    expect(
      await new FcmPushSender(creds, fakeFetch(500).fn).send('t', { ...msg, highPriority: false }),
    ).toBe('failed');
    const broken = vi.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    expect(await new FcmPushSender(creds, broken).send('t', msg)).toBe('failed');
  });

  it('logs instead of sending when FCM is not configured', async () => {
    expect(await new LogPushSender().send('token-abcdef', msg)).toBe('skipped');
  });
});
