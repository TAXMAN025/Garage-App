import { HttpException, UnauthorizedException } from '@nestjs/common';
import type { OtpSender } from './otp.sender.js';
import {
  DEV_OTP,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_MS,
  OTP_SENDS_PER_IDENTITY,
  OTP_TTL_MS,
  OtpService,
} from './otp.service.js';
import { MemoryOtpStore } from './otp.store.js';
import { FakeClock, testEnv } from './testing.js';

const PHONE = '+919876543210';

const setup = (devMode = false) => {
  const clock = new FakeClock();
  const store = new MemoryOtpStore(clock);
  const sent: string[] = [];
  const sender: OtpSender = { send: async (_c, _to, code) => void sent.push(code) };
  const service = new OtpService(store, sender, clock, testEnv({ OTP_DEV_MODE: devMode }));
  const lastCode = () => {
    const code = sent.at(-1);
    if (!code) throw new Error('no code sent');
    return code;
  };
  return { clock, store, service, sent, lastCode };
};

const status = async (p: Promise<unknown>): Promise<number> => {
  try {
    await p;
    return 200;
  } catch (e) {
    if (e instanceof HttpException) return e.getStatus();
    throw e;
  }
};

describe('OtpService', () => {
  it('sends a 6-digit code and accepts it once', async () => {
    const { service, lastCode } = setup();
    await service.send('phone', PHONE, 'customer', '1.1.1.1');
    expect(lastCode()).toMatch(/^\d{6}$/);
    await expect(service.verify('phone', PHONE, 'customer', lastCode())).resolves.toBeUndefined();
    // single use
    await expect(service.verify('phone', PHONE, 'customer', lastCode())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('stores only a hash of the code', async () => {
    const { service, store, lastCode } = setup();
    await service.send('phone', PHONE, 'customer', '1.1.1.1');
    const record = await store.getOtp(`otp:phone:${PHONE}`);
    expect(record?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(record)).not.toContain(lastCode());
  });

  it('expires the code after 5 minutes', async () => {
    const { service, clock, lastCode } = setup();
    await service.send('phone', PHONE, 'customer', '1.1.1.1');
    clock.advance(OTP_TTL_MS - 1000);
    const code = lastCode();
    // still valid just before expiry: check with a wrong code first to prove it exists
    expect(
      await status(
        service.verify('phone', PHONE, 'customer', code === '000000' ? '111111' : '000000'),
      ),
    ).toBe(401);
    clock.advance(1001);
    await expect(service.verify('phone', PHONE, 'customer', code)).rejects.toThrow(/expired/i);
  });

  it(`burns the code after ${OTP_MAX_ATTEMPTS} wrong attempts, even if the right code follows`, async () => {
    const { service, lastCode } = setup();
    await service.send('email', 'a@example.test', 'mechanic', '1.1.1.1');
    const right = lastCode();
    const wrong = right === '999999' ? '888888' : '999999';
    const results: number[] = [];
    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++)
      results.push(await status(service.verify('email', 'a@example.test', 'mechanic', wrong)));
    expect(results.slice(0, OTP_MAX_ATTEMPTS - 1)).toEqual(Array(OTP_MAX_ATTEMPTS - 1).fill(401));
    expect(results.at(-1)).toBe(429);
    expect(await status(service.verify('email', 'a@example.test', 'mechanic', right))).toBe(401);
  });

  it('rejects a code verified for a different role than it was sent for', async () => {
    const { service, lastCode } = setup();
    await service.send('phone', PHONE, 'customer', '1.1.1.1');
    expect(await status(service.verify('phone', PHONE, 'mechanic', lastCode()))).toBe(401);
  });

  it('enforces a 30 s resend cooldown and a per-number hourly limit', async () => {
    const { service, clock } = setup();
    await service.send('phone', PHONE, 'customer', '1.1.1.1');
    expect(await status(service.send('phone', PHONE, 'customer', '1.1.1.1'))).toBe(429);
    for (let i = 1; i < OTP_SENDS_PER_IDENTITY; i++) {
      clock.advance(OTP_RESEND_MS);
      expect(await status(service.send('phone', PHONE, 'customer', '1.1.1.1'))).toBe(200);
    }
    clock.advance(OTP_RESEND_MS);
    expect(await status(service.send('phone', PHONE, 'customer', '1.1.1.1'))).toBe(429);
  });

  it('limits sends per IP across numbers', async () => {
    const { service } = setup();
    const codes: number[] = [];
    for (let i = 0; i < 21; i++)
      codes.push(
        await status(
          service.send('phone', `+9198765432${String(i).padStart(2, '0')}`, 'customer', '9.9.9.9'),
        ),
      );
    expect(codes.slice(0, 20).every((c) => c === 200)).toBe(true);
    expect(codes[20]).toBe(429);
  });

  it('accepts 123456 and sends nothing in OTP_DEV_MODE', async () => {
    const { service, sent } = setup(true);
    await service.send('phone', PHONE, 'customer', '1.1.1.1');
    expect(sent).toHaveLength(0);
    await expect(service.verify('phone', PHONE, 'customer', DEV_OTP)).resolves.toBeUndefined();
  });

  it('a new code replaces the previous one', async () => {
    const { service, clock, lastCode } = setup();
    await service.send('phone', PHONE, 'customer', '1.1.1.1');
    const first = lastCode();
    clock.advance(OTP_RESEND_MS);
    await service.send('phone', PHONE, 'customer', '1.1.1.1');
    const second = lastCode();
    if (first !== second)
      expect(await status(service.verify('phone', PHONE, 'customer', first))).toBe(401);
    expect(await status(service.verify('phone', PHONE, 'customer', second))).toBe(200);
  });
});
