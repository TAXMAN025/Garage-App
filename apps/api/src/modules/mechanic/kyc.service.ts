import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  DocStatus,
  DocType,
  Equipment,
  KycStatus,
  MechanicProfile,
  PresignedUpload,
  Skill,
} from '@garage/shared-types';
import { type KycSubmitInput, type KycUploadRequest, REQUIRED_KYC_DOCS } from '@garage/validation';
import { PrismaService } from '../../database/prisma.service.js';
import { vehicleTypeToDb } from '../customer/vehicles.service.js';
import { MAX_UPLOAD_BYTES, STORAGE, type StorageService } from '../storage/storage.service.js';
import { hasPaidForKyc } from '../subscriptions/subscription-store.js';

const EXT: Record<KycUploadRequest['contentType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const VT_FROM_DB = { two_w: '2W', four_w: '4W', commercial: 'commercial' } as const;

/** Statuses from which a mechanic may (re)submit. */
const SUBMITTABLE: KycStatus[] = ['pending', 'rejected'];

/** Storage key prefix a mechanic may reference: their own folder only. */
export const kycPrefix = (mechanicId: string) => `kyc/${mechanicId}/`;
export const avatarPrefix = (userId: string) => `avatars/${userId}/`;

@Injectable()
export class KycService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE) private readonly storage: StorageService,
  ) {}

  async catalogueOptions(): Promise<{ skills: Skill[]; equipment: Equipment[] }> {
    const [skills, equipment] = await Promise.all([
      this.prisma.skill.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, code: true, name: true },
      }),
      this.prisma.equipment.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, code: true, name: true },
      }),
    ]);
    return { skills, equipment };
  }

  /** Presigned PUT into the mechanic's private folder. The key is returned so submit can reference it. */
  async createUpload(mechanicId: string, req: KycUploadRequest): Promise<PresignedUpload> {
    const prefix = req.purpose === 'avatar' ? avatarPrefix(mechanicId) : kycPrefix(mechanicId);
    const key = `${prefix}${req.purpose}-${randomUUID()}.${EXT[req.contentType]}`;
    return this.storage.presignUpload(key, req.contentType);
  }

  private async assertUploaded(key: string, prefix: string): Promise<void> {
    if (!key.startsWith(prefix) || key.includes('..'))
      throw new ForbiddenException('That file does not belong to you');
    const size = await this.storage.size(key);
    if (size === null)
      throw new BadRequestException('A document upload did not finish. Upload it again.');
    if (size > MAX_UPLOAD_BYTES) throw new BadRequestException('A document is too large');
  }

  async submit(mechanicId: string, input: KycSubmitInput): Promise<MechanicProfile> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: mechanicId },
      include: { mechanicProfile: true },
    });
    if (!user.phoneVerifiedAt) {
      throw new ForbiddenException({
        message: 'Verify your mobile number before submitting KYC',
        code: 'phone_required',
      });
    }
    const status = (user.mechanicProfile?.kycStatus ?? 'pending') as KycStatus;
    if (!SUBMITTABLE.includes(status)) {
      throw new ConflictException(
        status === 'submitted' ? 'Your KYC is already under review' : `KYC is ${status}`,
      );
    }

    // Mechanics buy the subscription before KYC (docs/ARCHITECTURE.md "Business model").
    if (!(await hasPaidForKyc(this.prisma, mechanicId))) {
      throw new ForbiddenException({
        message: 'Buy the ₹799 subscription before submitting KYC',
        code: 'subscription_required',
      });
    }

    const types = input.documents.map((d) => d.docType);
    if (new Set(types).size !== types.length)
      throw new BadRequestException('Each document type can be sent once');

    // Every referenced file must be the mechanic's own and actually uploaded.
    for (const d of input.documents) await this.assertUploaded(d.fileKey, kycPrefix(mechanicId));
    if (input.avatarKey) await this.assertUploaded(input.avatarKey, avatarPrefix(mechanicId));

    const [skillCount, equipmentCount] = await Promise.all([
      this.prisma.skill.count({ where: { id: { in: input.skillIds } } }),
      this.prisma.equipment.count({ where: { id: { in: input.equipmentIds } } }),
    ]);
    if (skillCount !== new Set(input.skillIds).size) throw new BadRequestException('Unknown skill');
    if (equipmentCount !== new Set(input.equipmentIds).size)
      throw new BadRequestException('Unknown equipment');

    await this.prisma.$transaction(async (tx) => {
      // Documents: replace the types sent; keep the rest (approved ones stay approved).
      for (const d of input.documents) {
        await tx.mechanicDocument.deleteMany({ where: { mechanicId, docType: d.docType } });
        await tx.mechanicDocument.create({
          data: {
            mechanicId,
            docType: d.docType,
            fileKey: d.fileKey,
            docNumberMasked: d.last4,
            status: 'pending',
          },
        });
      }
      const docs = await tx.mechanicDocument.findMany({
        where: { mechanicId },
        select: { docType: true, status: true },
      });
      const missing = REQUIRED_KYC_DOCS.filter(
        (t) => !docs.some((d) => d.docType === t && d.status !== 'rejected'),
      );
      if (missing.length) throw new BadRequestException(`Missing documents: ${missing.join(', ')}`);

      await tx.user.update({
        where: { id: mechanicId },
        data: { name: input.name, ...(input.avatarKey ? { avatarUrl: input.avatarKey } : {}) },
      });

      await tx.mechanicSkill.deleteMany({ where: { mechanicId } });
      await tx.mechanicSkill.createMany({
        data: [...new Set(input.skillIds)].map((skillId) => ({ mechanicId, skillId })),
      });
      await tx.mechanicVehicleType.deleteMany({ where: { mechanicId } });
      await tx.mechanicVehicleType.createMany({
        data: [...new Set(input.vehicleTypes)].map((t) => ({
          mechanicId,
          vehicleType: vehicleTypeToDb(t),
        })),
      });
      await tx.mechanicEquipment.deleteMany({ where: { mechanicId } });
      if (input.equipmentIds.length) {
        await tx.mechanicEquipment.createMany({
          data: [...new Set(input.equipmentIds)].map((equipmentId) => ({
            mechanicId,
            equipmentId,
          })),
        });
      }

      // Bank: one primary account. Only the last 4 digits of the account number are stored.
      const b = input.bank;
      if (b) {
        await tx.mechanicBankAccount.deleteMany({ where: { mechanicId } });
        await tx.mechanicBankAccount.create({
          data: {
            mechanicId,
            accountHolder: b.holder ?? null,
            accountLast4: b.accountNumber ? b.accountNumber.slice(-4) : null,
            ifsc: b.ifsc ?? null,
            upiId: b.upiId ?? null,
            isPrimary: true,
          },
        });
      } else if ((await tx.mechanicBankAccount.count({ where: { mechanicId } })) === 0) {
        throw new BadRequestException('Add a bank account or a UPI ID');
      }

      await tx.mechanicProfile.upsert({
        where: { userId: mechanicId },
        create: { userId: mechanicId, kycStatus: 'submitted', homeArea: input.homeArea },
        update: {
          kycStatus: 'submitted',
          homeArea: input.homeArea,
          kycReviewedAt: null,
          kycReviewedById: null,
        },
      });
    });

    return this.profile(mechanicId);
  }

  async profile(mechanicId: string): Promise<MechanicProfile> {
    const u = await this.prisma.user.findUnique({
      where: { id: mechanicId },
      include: {
        mechanicProfile: true,
        mechanicSkills: { include: { skill: true } },
        mechanicVehicleTypes: true,
        mechanicEquipment: { include: { equipment: true } },
        mechanicDocuments: { orderBy: { createdAt: 'asc' } },
        bankAccounts: { where: { isPrimary: true }, take: 1 },
      },
    });
    if (!u || u.role !== 'mechanic') throw new NotFoundException('Mechanic not found');
    const p = u.mechanicProfile;
    const bank = u.bankAccounts[0];
    const avatarUrl = u.avatarUrl ? await this.storage.presignDownload(u.avatarUrl) : null;
    return {
      id: u.id,
      name: u.name ?? '',
      avatarUrl,
      ratingAvg: Number(p?.ratingAvg ?? 0),
      ratingCount: p?.ratingCount ?? 0,
      jobsCompleted: p?.jobsCompleted ?? 0,
      vehicleNumber: null,
      maskedPhone: u.phone ? `${u.phone.slice(0, 3)} ••••• ${u.phone.slice(-3)}` : '',
      kycStatus: (p?.kycStatus ?? 'pending') as KycStatus,
      homeArea: p?.homeArea ?? null,
      isOnline: p?.isOnline ?? false,
      skills: u.mechanicSkills.map((s) => ({
        id: s.skill.id,
        code: s.skill.code,
        name: s.skill.name,
      })),
      vehicleTypes: u.mechanicVehicleTypes.map((v) => VT_FROM_DB[v.vehicleType]),
      equipment: u.mechanicEquipment.map((e) => ({
        id: e.equipment.id,
        code: e.equipment.code,
        name: e.equipment.name,
      })),
      documents: u.mechanicDocuments.map((d) => ({
        id: d.id,
        docType: d.docType as DocType,
        docNumberMasked: d.docNumberMasked,
        status: d.status as DocStatus,
        rejectionReason: d.rejectionReason,
      })),
      bank: bank
        ? {
            accountHolder: bank.accountHolder ?? '',
            accountLast4: bank.accountLast4 ?? '',
            ifsc: bank.ifsc ?? '',
            upiId: bank.upiId,
          }
        : null,
      acceptanceRate: Number(p?.acceptanceRate ?? 0),
      cashBalanceOwed: Number(p?.cashBalanceOwed ?? 0),
    };
  }

  /** Short-lived link for a mechanic to view their own document. */
  async documentUrl(mechanicId: string, documentId: string): Promise<{ url: string }> {
    const doc = await this.prisma.mechanicDocument.findFirst({
      where: { id: documentId, mechanicId },
    });
    if (!doc) throw new NotFoundException('Document not found');
    return { url: await this.storage.presignDownload(doc.fileKey) };
  }

  /**
   * Undo a mechanic sign-up before anything was submitted for review, so the phone number can be
   * used again (for example as a customer). Refused once KYC was submitted or any job/offer exists.
   */
  async cancelSignup(userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const profile = await tx.mechanicProfile.findUnique({
        where: { userId },
        select: { kycStatus: true },
      });
      if (!profile) throw new NotFoundException('Mechanic profile not found');
      if (profile.kycStatus !== 'pending') {
        throw new ConflictException(
          'Your documents were already submitted. Contact support to close this account.',
        );
      }
      const [docs, jobs, offers] = await Promise.all([
        tx.mechanicDocument.count({ where: { mechanicId: userId } }),
        tx.job.count({ where: { mechanicId: userId } }),
        tx.jobOffer.count({ where: { mechanicId: userId } }),
      ]);
      if (docs + jobs + offers > 0) {
        throw new ConflictException('This account has activity. Contact support to close it.');
      }
      // A real (Razorpay) payment needs a refund first; mock payments moved no money.
      const realPayments = await tx.subscriptionPayment.count({
        where: { mechanicId: userId, gateway: { not: 'mock' } },
      });
      if (realPayments > 0) {
        throw new ConflictException(
          'You paid for a subscription. Contact support to close this account.',
        );
      }
      await tx.subscriptionPayment.deleteMany({ where: { mechanicId: userId } });
      await tx.mechanicSubscription.deleteMany({ where: { mechanicId: userId } });
      await tx.mechanicSkill.deleteMany({ where: { mechanicId: userId } });
      await tx.mechanicVehicleType.deleteMany({ where: { mechanicId: userId } });
      await tx.mechanicEquipment.deleteMany({ where: { mechanicId: userId } });
      await tx.mechanicBankAccount.deleteMany({ where: { mechanicId: userId } });
      await tx.userDevice.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.refreshToken.deleteMany({ where: { userId } });
      await tx.mechanicProfile.delete({ where: { userId } });
      await tx.user.delete({ where: { id: userId } });
    });
  }
}
