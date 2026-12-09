import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

export interface RefreshTokenRow {
  id: string;
  subjectType: 'user' | 'admin';
  subjectId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface NewRefreshToken {
  subjectType: 'user' | 'admin';
  subjectId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent?: string | null;
}

/** Persistence for refresh tokens (Postgres in the app, in-memory in unit tests). */
export interface RefreshTokenRepo {
  create(token: NewRefreshToken): Promise<string>;
  findByHash(tokenHash: string): Promise<RefreshTokenRow | null>;
  /** Revoke one token if it is still active. Returns false if it was already revoked (lost a race). */
  revokeIfActive(id: string, at: Date, replacedById?: string): Promise<boolean>;
  revokeFamily(familyId: string, at: Date): Promise<void>;
}

export const REFRESH_TOKEN_REPO = Symbol('REFRESH_TOKEN_REPO');

@Injectable()
export class PrismaRefreshTokenRepo implements RefreshTokenRepo {
  constructor(private readonly prisma: PrismaService) {}

  async create(t: NewRefreshToken): Promise<string> {
    const row = await this.prisma.refreshToken.create({
      data: {
        subjectType: t.subjectType,
        userId: t.subjectType === 'user' ? t.subjectId : null,
        adminId: t.subjectType === 'admin' ? t.subjectId : null,
        familyId: t.familyId,
        tokenHash: t.tokenHash,
        expiresAt: t.expiresAt,
        userAgent: t.userAgent?.slice(0, 300) ?? null,
      },
      select: { id: true },
    });
    return row.id;
  }

  async findByHash(tokenHash: string): Promise<RefreshTokenRow | null> {
    const r = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!r) return null;
    const subjectId = r.userId ?? r.adminId;
    if (!subjectId || (r.subjectType !== 'user' && r.subjectType !== 'admin')) return null;
    return {
      id: r.id,
      subjectType: r.subjectType,
      subjectId,
      familyId: r.familyId,
      tokenHash: r.tokenHash,
      expiresAt: r.expiresAt,
      revokedAt: r.revokedAt,
    };
  }

  async revokeIfActive(id: string, at: Date, replacedById?: string): Promise<boolean> {
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: at, replacedById: replacedById ?? null },
    });
    return count === 1;
  }

  async revokeFamily(familyId: string, at: Date): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: at },
    });
  }
}
