import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthTokens } from '@garage/shared-types';
import { errors, jwtVerify, SignJWT } from 'jose';
import { CLOCK, type Clock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import type { AuthPrincipal } from './auth.types.js';
import { REFRESH_TOKEN_REPO, type RefreshTokenRepo } from './refresh-token.repo.js';

export const ACCESS_TTL_S = 15 * 60;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60_000;
const ISSUER = 'garage-api';
const AUDIENCE = 'garage';

const isAdminRole = (r: unknown) =>
  r === 'super_admin' || r === 'ops' || r === 'support' || r === 'finance';
const isUserRole = (r: unknown) => r === 'customer' || r === 'mechanic';

@Injectable()
export class TokensService {
  private readonly accessKey: Uint8Array;

  constructor(
    @Inject(REFRESH_TOKEN_REPO) private readonly repo: RefreshTokenRepo,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
  }

  private hashRefresh(token: string): string {
    return createHmac('sha256', this.env.JWT_REFRESH_SECRET).update(token).digest('hex');
  }

  private async signAccess(p: AuthPrincipal): Promise<{ token: string; expiresAt: Date }> {
    const nowS = Math.floor(this.clock.now() / 1000);
    const token = await new SignJWT({ typ: p.typ, role: p.role })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(p.sub)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(nowS)
      .setExpirationTime(nowS + ACCESS_TTL_S)
      .sign(this.accessKey);
    return { token, expiresAt: new Date((nowS + ACCESS_TTL_S) * 1000) };
  }

  /** Verify an access token; throws 401 on anything wrong (signature, expiry, claims). */
  async verifyAccess(token: string): Promise<AuthPrincipal> {
    try {
      const { payload } = await jwtVerify(token, this.accessKey, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ['HS256'],
        currentDate: new Date(this.clock.now()),
      });
      const { sub, typ, role } = payload;
      if (typeof sub === 'string' && typ === 'user' && isUserRole(role)) {
        return { typ, sub, role: role as 'customer' | 'mechanic' };
      }
      if (typeof sub === 'string' && typ === 'admin' && isAdminRole(role)) {
        return { typ, sub, role: role as 'super_admin' | 'ops' | 'support' | 'finance' };
      }
      throw new UnauthorizedException('Invalid token');
    } catch (error) {
      if (error instanceof errors.JWTExpired) throw new UnauthorizedException('Token expired');
      throw new UnauthorizedException('Invalid token');
    }
  }

  private async issue(p: AuthPrincipal, familyId: string, userAgent?: string | null) {
    const refreshToken = randomBytes(32).toString('base64url');
    const refreshExpiresAt = new Date(this.clock.now() + REFRESH_TTL_MS);
    const id = await this.repo.create({
      subjectType: p.typ,
      subjectId: p.sub,
      familyId,
      tokenHash: this.hashRefresh(refreshToken),
      expiresAt: refreshExpiresAt,
      userAgent,
    });
    const access = await this.signAccess(p);
    const tokens: AuthTokens = {
      accessToken: access.token,
      accessExpiresAt: access.expiresAt.toISOString(),
      refreshToken,
      refreshExpiresAt: refreshExpiresAt.toISOString(),
    };
    return { id, tokens };
  }

  /** New login: a fresh token family. */
  async issueForLogin(p: AuthPrincipal, userAgent?: string | null): Promise<AuthTokens> {
    return (await this.issue(p, randomUUID(), userAgent)).tokens;
  }

  /**
   * Rotate a refresh token: the old one is revoked and a new one in the same family is returned.
   * Presenting a token that was already rotated means it leaked (or a race): the whole family is
   * revoked, so every device holding a token from that login must sign in again.
   *
   * `resolve` re-reads the subject so blocked users / deactivated admins and role changes take effect.
   */
  async rotate(
    refreshToken: string,
    resolve: (subjectType: 'user' | 'admin', subjectId: string) => Promise<AuthPrincipal | null>,
    userAgent?: string | null,
  ): Promise<{ principal: AuthPrincipal; tokens: AuthTokens }> {
    const row = await this.repo.findByHash(this.hashRefresh(refreshToken));
    const now = new Date(this.clock.now());
    if (!row) throw new UnauthorizedException('Invalid refresh token');
    if (row.revokedAt) {
      await this.repo.revokeFamily(row.familyId, now);
      throw new UnauthorizedException('Refresh token reused; please sign in again');
    }
    if (row.expiresAt <= now) throw new UnauthorizedException('Refresh token expired');

    const principal = await resolve(row.subjectType, row.subjectId);
    if (!principal) {
      await this.repo.revokeFamily(row.familyId, now);
      throw new UnauthorizedException('Account is not active');
    }
    // Revoke first so two concurrent refreshes with the same token can't both succeed.
    if (!(await this.repo.revokeIfActive(row.id, now))) {
      await this.repo.revokeFamily(row.familyId, now);
      throw new UnauthorizedException('Refresh token reused; please sign in again');
    }
    const next = await this.issue(principal, row.familyId, userAgent);
    return { principal, tokens: next.tokens };
  }

  /** Logout: revoke the family this token belongs to. Unknown tokens are ignored. */
  async revoke(refreshToken: string): Promise<void> {
    const row = await this.repo.findByHash(this.hashRefresh(refreshToken));
    if (row) await this.repo.revokeFamily(row.familyId, new Date(this.clock.now()));
  }
}
