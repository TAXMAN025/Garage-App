import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AdminCustomerRow,
  AdminMechanicDetail,
  AdminMechanicRow,
  DocStatus,
  DocType,
  KycStatus,
  Page,
} from '@garage/shared-types';
import { type KycDecisionInput, REQUIRED_KYC_DOCS } from '@garage/validation';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { STORAGE, type StorageService } from '../storage/storage.service.js';
import { AuditService } from './audit.service.js';
import { activateOnKycApproval } from '../subscriptions/subscription-store.js';

const VT = { two_w: '2W', four_w: '4W', commercial: 'commercial' } as const;
type Status = AdminMechanicRow['status'];

const search = (q?: string): Prisma.UserWhereInput =>
  q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q.replace(/\s/g, '') } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      }
    : {};

const mechanicInclude = {
  mechanicProfile: true,
  mechanicSkills: { include: { skill: true } },
  mechanicVehicleTypes: true,
  mechanicDocuments: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.UserInclude;

type MechanicUser = Prisma.UserGetPayload<{ include: typeof mechanicInclude }>;

const toMechanicRow = (u: MechanicUser): AdminMechanicRow => ({
  id: u.id,
  name: u.name,
  phone: u.phone,
  email: u.email,
  kycStatus: (u.mechanicProfile?.kycStatus ?? 'pending') as KycStatus,
  homeArea: u.mechanicProfile?.homeArea ?? null,
  status: u.status as Status,
  isOnline: u.mechanicProfile?.isOnline ?? false,
  ratingAvg: Number(u.mechanicProfile?.ratingAvg ?? 0),
  jobsCompleted: u.mechanicProfile?.jobsCompleted ?? 0,
  skills: u.mechanicSkills.map((s) => s.skill.name),
  vehicleTypes: u.mechanicVehicleTypes.map((v) => VT[v.vehicleType]),
  pendingDocuments: u.mechanicDocuments.filter((d) => d.status === 'pending').length,
  createdAt: u.createdAt.toISOString(),
});

@Injectable()
export class AdminPeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(STORAGE) private readonly storage: StorageService,
  ) {}

  async listMechanics(query: {
    q?: string;
    kycStatus?: KycStatus;
    page: number;
    pageSize: number;
  }): Promise<Page<AdminMechanicRow>> {
    const where: Prisma.UserWhereInput = {
      role: 'mechanic',
      deletedAt: null,
      ...search(query.q),
      ...(query.kycStatus ? { mechanicProfile: { kycStatus: query.kycStatus } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: mechanicInclude,
        // KYC queue: oldest submission first is fairest; otherwise newest first.
        orderBy: query.kycStatus === 'submitted' ? { updatedAt: 'asc' } : { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items: rows.map(toMechanicRow), total, page: query.page, pageSize: query.pageSize };
  }

  async mechanic(id: string): Promise<AdminMechanicDetail> {
    const u = await this.prisma.user.findFirst({
      where: { id, role: 'mechanic' },
      include: {
        ...mechanicInclude,
        mechanicEquipment: { include: { equipment: true } },
        bankAccounts: { where: { isPrimary: true }, take: 1 },
      },
    });
    if (!u) throw new NotFoundException('Mechanic not found');
    const reviewer = u.mechanicProfile?.kycReviewedById
      ? await this.prisma.adminUser.findUnique({
          where: { id: u.mechanicProfile.kycReviewedById },
          select: { name: true, email: true },
        })
      : null;
    const bank = u.bankAccounts[0];
    return {
      ...toMechanicRow(u),
      avatarUrl: u.avatarUrl ? await this.storage.presignDownload(u.avatarUrl) : null,
      equipment: u.mechanicEquipment.map((e) => e.equipment.name),
      documents: await Promise.all(
        u.mechanicDocuments.map(async (d) => ({
          id: d.id,
          docType: d.docType as DocType,
          docNumberMasked: d.docNumberMasked,
          status: d.status as DocStatus,
          rejectionReason: d.rejectionReason,
          url: await this.storage.presignDownload(d.fileKey),
          uploadedAt: d.createdAt.toISOString(),
        })),
      ),
      bank: bank
        ? {
            accountHolder: bank.accountHolder,
            accountLast4: bank.accountLast4,
            ifsc: bank.ifsc,
            upiId: bank.upiId,
          }
        : null,
      kycReviewedAt: u.mechanicProfile?.kycReviewedAt?.toISOString() ?? null,
      kycReviewedBy: reviewer ? (reviewer.name ?? reviewer.email) : null,
    };
  }

  /**
   * Apply per-document decisions. The mechanic becomes approved when every required document is
   * approved and nothing is pending; any rejection sends them back to fix it ("rejected").
   */
  async decideKyc(
    adminId: string,
    mechanicId: string,
    input: KycDecisionInput,
  ): Promise<AdminMechanicDetail> {
    await this.prisma.$transaction(async (tx) => {
      const profile = await tx.mechanicProfile.findUnique({ where: { userId: mechanicId } });
      if (!profile) throw new NotFoundException('Mechanic not found');
      if (profile.kycStatus !== 'submitted')
        throw new ConflictException(`KYC is ${profile.kycStatus}, not waiting for review`);

      const docs = await tx.mechanicDocument.findMany({ where: { mechanicId } });
      for (const d of input.decisions) {
        if (!docs.some((x) => x.id === d.documentId))
          throw new BadRequestException('Document does not belong to this mechanic');
      }
      const before = {
        kycStatus: profile.kycStatus,
        documents: docs.map((d) => ({ id: d.id, status: d.status })),
      };

      for (const d of input.decisions) {
        await tx.mechanicDocument.update({
          where: { id: d.documentId },
          data: {
            status: d.status,
            rejectionReason: d.status === 'rejected' ? (d.reason ?? null) : null,
            reviewedById: adminId,
          },
        });
      }
      const after = await tx.mechanicDocument.findMany({ where: { mechanicId } });
      const anyRejected = after.some((d) => d.status === 'rejected');
      const allApproved =
        !after.some((d) => d.status === 'pending') &&
        REQUIRED_KYC_DOCS.every((t) =>
          after.some((d) => d.docType === t && d.status === 'approved'),
        );
      const kycStatus = anyRejected ? 'rejected' : allApproved ? 'approved' : 'submitted';

      const now = new Date();
      await tx.mechanicProfile.update({
        where: { userId: mechanicId },
        data: { kycStatus, kycReviewedAt: now, kycReviewedById: adminId },
      });
      // A subscription paid before review starts its 30 days now.
      const subscriptionStarted =
        kycStatus === 'approved' && (await activateOnKycApproval(tx, mechanicId, now));
      await this.audit.record(tx, {
        adminId,
        action: 'kyc.decide',
        entity: 'mechanic',
        entityId: mechanicId,
        before,
        after: {
          kycStatus,
          subscriptionStarted,
          documents: after.map((d) => ({ id: d.id, status: d.status, reason: d.rejectionReason })),
        },
      });
    });
    return this.mechanic(mechanicId);
  }

  async listCustomers(query: {
    q?: string;
    page: number;
    pageSize: number;
  }): Promise<Page<AdminCustomerRow>> {
    const where: Prisma.UserWhereInput = { role: 'customer', deletedAt: null, ...search(query.q) };
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: {
          _count: { select: { vehicles: { where: { deletedAt: null } }, customerJobs: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      items: rows.map((u) => ({
        id: u.id,
        name: u.name,
        phone: u.phone,
        email: u.email,
        phoneVerified: !!u.phoneVerifiedAt,
        status: u.status as Status,
        vehicles: u._count.vehicles,
        jobs: u._count.customerJobs,
        createdAt: u.createdAt.toISOString(),
        lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /** Block or unblock an app user. Blocking also ends their sessions (refresh tokens revoked). */
  async setUserStatus(
    adminId: string,
    userId: string,
    status: 'active' | 'blocked',
  ): Promise<{ id: string; status: string }> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, status: true },
      });
      if (!user) throw new NotFoundException('User not found');
      if (user.status === 'deleted') throw new ConflictException('Account is deleted');
      await tx.user.update({ where: { id: userId }, data: { status } });
      if (status === 'blocked') {
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.record(tx, {
        adminId,
        action: status === 'blocked' ? 'user.block' : 'user.unblock',
        entity: 'user',
        entityId: userId,
        before: { status: user.status },
        after: { status },
      });
      return { id: userId, status };
    });
  }
}
