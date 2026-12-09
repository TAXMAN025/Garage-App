import { UnauthorizedException } from '@nestjs/common';
import type { AuthPrincipal } from './auth.types.js';
import { FakeClock, MemoryRefreshTokenRepo, testEnv } from './testing.js';
import { ACCESS_TTL_S, REFRESH_TTL_MS, TokensService } from './tokens.service.js';

const customer: AuthPrincipal = { typ: 'user', sub: 'user-1', role: 'customer' };

const setup = () => {
  const clock = new FakeClock();
  const repo = new MemoryRefreshTokenRepo();
  const tokens = new TokensService(repo, clock, testEnv());
  let active = true;
  const resolve = async (_t: 'user' | 'admin', id: string): Promise<AuthPrincipal | null> =>
    active ? { ...customer, sub: id } : null;
  return { clock, repo, tokens, resolve, block: () => (active = false) };
};

describe('TokensService', () => {
  it('issues a 15-minute access token that verifies to the same principal', async () => {
    const { tokens, clock } = setup();
    const t = await tokens.issueForLogin(customer);
    await expect(tokens.verifyAccess(t.accessToken)).resolves.toEqual(customer);
    expect(Date.parse(t.accessExpiresAt) - clock.now()).toBe(ACCESS_TTL_S * 1000);
    clock.advance(ACCESS_TTL_S * 1000 + 1000);
    await expect(tokens.verifyAccess(t.accessToken)).rejects.toThrow(/expired/i);
  });

  it('rejects tampered and foreign-key tokens', async () => {
    const { tokens } = setup();
    const t = await tokens.issueForLogin(customer);
    const [h, p, s] = t.accessToken.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({ typ: 'admin', role: 'super_admin', sub: 'x' }),
    ).toString('base64url');
    await expect(tokens.verifyAccess(`${h}.${forgedPayload}.${s}`)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    const other = new TokensService(
      new MemoryRefreshTokenRepo(),
      new FakeClock(),
      testEnv({ JWT_ACCESS_SECRET: 'another-secret-0123456789' }),
    );
    await expect(other.verifyAccess(`${h}.${p}.${s}`)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('stores refresh tokens hashed, never in plain text', async () => {
    const { tokens, repo } = setup();
    const t = await tokens.issueForLogin(customer);
    const [row] = [...repo.rows.values()];
    expect(row?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row?.tokenHash).not.toContain(t.refreshToken);
  });

  it('rotates: each refresh returns a new pair and revokes the old refresh token', async () => {
    const { tokens, resolve, repo } = setup();
    const first = await tokens.issueForLogin(customer);
    const second = (await tokens.rotate(first.refreshToken, resolve)).tokens;
    expect(second.refreshToken).not.toBe(first.refreshToken);
    const third = (await tokens.rotate(second.refreshToken, resolve)).tokens;
    expect(third.refreshToken).not.toBe(second.refreshToken);
    const rows = [...repo.rows.values()];
    expect(rows).toHaveLength(3);
    expect(new Set(rows.map((r) => r.familyId)).size).toBe(1);
    expect(rows.filter((r) => !r.revokedAt)).toHaveLength(1);
  });

  it('detects reuse of a rotated token and revokes the whole family', async () => {
    const { tokens, resolve } = setup();
    const first = await tokens.issueForLogin(customer);
    const second = (await tokens.rotate(first.refreshToken, resolve)).tokens;
    await expect(tokens.rotate(first.refreshToken, resolve)).rejects.toThrow(/reused/i);
    // the legitimate holder's newer token is now dead too
    await expect(tokens.rotate(second.refreshToken, resolve)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('keeps other logins (families) alive when one is revoked', async () => {
    const { tokens, resolve } = setup();
    const phone = await tokens.issueForLogin(customer);
    const tablet = await tokens.issueForLogin(customer);
    await tokens.revoke(phone.refreshToken);
    await expect(tokens.rotate(phone.refreshToken, resolve)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(tokens.rotate(tablet.refreshToken, resolve)).resolves.toBeDefined();
  });

  it('expires refresh tokens after 30 days', async () => {
    const { tokens, resolve, clock } = setup();
    const t = await tokens.issueForLogin(customer);
    clock.advance(REFRESH_TTL_MS + 1);
    await expect(tokens.rotate(t.refreshToken, resolve)).rejects.toThrow(/expired/i);
  });

  it('refuses refresh for a blocked account', async () => {
    const { tokens, resolve, block } = setup();
    const t = await tokens.issueForLogin(customer);
    block();
    await expect(tokens.rotate(t.refreshToken, resolve)).rejects.toThrow(/not active/i);
  });

  it('rejects unknown refresh tokens', async () => {
    const { tokens, resolve } = setup();
    await expect(tokens.rotate('not-a-real-token-xxxxxxxxxxxxxxxx', resolve)).rejects.toThrow(
      /invalid/i,
    );
  });
});
