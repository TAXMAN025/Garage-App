import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type {
  AdminLoginResult,
  AdminMe,
  AdminRole,
  KycStatus,
  Me,
  OtpChannel,
  OtpVerifyResult,
  UserRole,
} from '@garage/shared-types';
import argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service.js';
import type { User } from '../../generated/prisma/client.js';
import type { AuthPrincipal } from './auth.types.js';
import { OtpService } from './otp.service.js';
import { TokensService } from './tokens.service.js';

// A real argon2id hash of a random string, verified when the email is unknown so response time doesn't
// reveal which admin emails exist.
const DUMMY_HASH =
  '$argon2id$v=19$m=65536,t=3,p=4$nfqwW48K4pMh4WIehGvjUw$I1CIuU7lrpxMlzaj/8pAbzGfypy0PlaCu24J/QuP4L4';

export const toMe = (u: User, kycStatus?: string | null): Me => ({
  id: u.id,
  role: u.role,
  name: u.name,
  phone: u.phone,
  email: u.email,
  phoneVerifiedAt: u.phoneVerifiedAt?.toISOString() ?? null,
  emailVerifiedAt: u.emailVerifiedAt?.toISOString() ?? null,
  ...(u.role === 'mechanic' ? { kycStatus: (kycStatus ?? 'pending') as KycStatus } : {}),
});

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly tokens: TokensService,
  ) {}

  private findUser(channel: OtpChannel, value: string, role: UserRole) {
    // Phone is unique across roles; email is unique per role.
    return channel === 'phone'
      ? this.prisma.user.findUnique({ where: { phone: value } })
      : this.prisma.user.findFirst({ where: { email: value, role } });
  }

  /** Refuse early when a phone already belongs to the other role (one account per phone). */
  async assertCanSend(channel: OtpChannel, value: string, role: UserRole): Promise<void> {
    if (channel !== 'phone') return;
    const existing = await this.prisma.user.findUnique({
      where: { phone: value },
      select: { role: true },
    });
    if (existing && existing.role !== role) {
      throw new ConflictException(
        `This number is registered as a ${existing.role} account. Choose "${existing.role === 'mechanic' ? "I'm a mechanic" : 'I need help'}" to log in.`,
      );
    }
  }

  async verifyOtp(
    input: { channel: OtpChannel; value: string; role: UserRole; code: string },
    userAgent?: string | null,
  ): Promise<OtpVerifyResult> {
    await this.otp.verify(input.channel, input.value, input.role, input.code);
    const now = new Date();
    const verified =
      input.channel === 'phone' ? { phoneVerifiedAt: now } : { emailVerifiedAt: now };

    let user = await this.findUser(input.channel, input.value, input.role);
    let isNewUser = false;
    if (user) {
      if (user.role !== input.role)
        throw new ConflictException(`This account is a ${user.role} account`);
      if (user.status !== 'active')
        throw new ForbiddenException('This account is blocked. Contact support.');
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { ...verified, lastLoginAt: now },
      });
    } else {
      isNewUser = true;
      const identity = input.channel === 'phone' ? { phone: input.value } : { email: input.value };
      user = await this.prisma.user.create({
        data: {
          role: input.role,
          ...identity,
          ...verified,
          lastLoginAt: now,
          ...(input.role === 'customer'
            ? { customerProfile: { create: {} } }
            : { mechanicProfile: { create: {} } }),
        },
      });
    }

    const kycStatus = await this.kycStatusOf(user);
    const tokens = await this.tokens.issueForLogin(
      { typ: 'user', sub: user.id, role: user.role },
      userAgent,
    );
    return { ...tokens, user: toMe(user, kycStatus), isNewUser };
  }

  async kycStatusOf(user: Pick<User, 'id' | 'role'>): Promise<string | null> {
    if (user.role !== 'mechanic') return null;
    const p = await this.prisma.mechanicProfile.findUnique({
      where: { userId: user.id },
      select: { kycStatus: true },
    });
    return p?.kycStatus ?? 'pending';
  }

  async adminLogin(
    email: string,
    password: string,
    userAgent?: string | null,
  ): Promise<AdminLoginResult> {
    const admin = await this.prisma.adminUser.findUnique({ where: { email } });
    const ok = await argon2.verify(admin?.passwordHash ?? DUMMY_HASH, password).catch(() => false);
    if (!admin || !ok || admin.isActive === false)
      throw new UnauthorizedException('Wrong email or password');
    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });
    const me: AdminMe = {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role as AdminRole,
    };
    const tokens = await this.tokens.issueForLogin(
      { typ: 'admin', sub: admin.id, role: me.role },
      userAgent,
    );
    return { ...tokens, admin: me };
  }

  /** Re-read the subject on refresh so blocks, deactivation and role changes apply within 15 minutes. */
  readonly resolvePrincipal = async (
    subjectType: 'user' | 'admin',
    id: string,
  ): Promise<AuthPrincipal | null> => {
    if (subjectType === 'user') {
      const u = await this.prisma.user.findUnique({
        where: { id },
        select: { role: true, status: true, deletedAt: true },
      });
      return u && u.status === 'active' && !u.deletedAt
        ? { typ: 'user', sub: id, role: u.role }
        : null;
    }
    const a = await this.prisma.adminUser.findUnique({
      where: { id },
      select: { role: true, isActive: true },
    });
    return a && a.isActive !== false ? { typ: 'admin', sub: id, role: a.role as AdminRole } : null;
  };
}
