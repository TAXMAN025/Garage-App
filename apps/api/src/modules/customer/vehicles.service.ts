import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Vehicle, VehicleType as SharedVehicleType } from '@garage/shared-types';
import type { VehicleCreateInput, VehicleUpdateInput } from '@garage/validation';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma, type Vehicle as VehicleRow, VehicleType } from '../../generated/prisma/client.js';

/** Prisma enum keys ↔ the '2W' / '4W' / 'commercial' values used by the apps. */
const toDb: Record<SharedVehicleType, VehicleType> = {
  '2W': VehicleType.two_w,
  '4W': VehicleType.four_w,
  commercial: VehicleType.commercial,
};
const fromDb: Record<VehicleType, SharedVehicleType> = {
  two_w: '2W',
  four_w: '4W',
  commercial: 'commercial',
};
export const vehicleTypeToDb = (t: SharedVehicleType): VehicleType => toDb[t];

export const toVehicle = (v: VehicleRow): Vehicle => ({
  id: v.id,
  type: fromDb[v.type],
  brand: v.brand,
  model: v.model,
  fuel: (v.fuel as Vehicle['fuel']) ?? null,
  year: v.year,
  plateNumber: v.plateNumber,
  isDefault: v.isDefault === true,
});

const isPlateClash = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

@Injectable()
export class VehiclesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(customerId: string): Promise<Vehicle[]> {
    const rows = await this.prisma.vehicle.findMany({
      where: { customerId, deletedAt: null },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return rows.map(toVehicle);
  }

  /** The first vehicle becomes the default; asking for default moves it from the old one. */
  async create(customerId: string, input: VehicleCreateInput): Promise<Vehicle> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const count = await tx.vehicle.count({ where: { customerId, deletedAt: null } });
        const makeDefault = count === 0 || input.isDefault === true;
        if (makeDefault) {
          await tx.vehicle.updateMany({
            where: { customerId, isDefault: true },
            data: { isDefault: false },
          });
        }
        const row = await tx.vehicle.create({
          data: {
            customerId,
            type: toDb[input.type],
            brand: input.brand,
            model: input.model,
            fuel: input.fuel,
            year: input.year,
            plateNumber: input.plateNumber,
            isDefault: makeDefault,
          },
        });
        return toVehicle(row);
      });
    } catch (e) {
      if (isPlateClash(e))
        throw new ConflictException('You already have a vehicle with this plate');
      throw e;
    }
  }

  async update(customerId: string, id: string, input: VehicleUpdateInput): Promise<Vehicle> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.vehicle.findFirst({ where: { id, customerId, deletedAt: null } });
        if (!existing) throw new NotFoundException('Vehicle not found');
        if (input.isDefault) {
          await tx.vehicle.updateMany({
            where: { customerId, isDefault: true, NOT: { id } },
            data: { isDefault: false },
          });
        }
        const row = await tx.vehicle.update({
          where: { id },
          data: {
            ...(input.type ? { type: toDb[input.type] } : {}),
            ...(input.brand !== undefined ? { brand: input.brand } : {}),
            ...(input.model !== undefined ? { model: input.model } : {}),
            ...(input.fuel !== undefined ? { fuel: input.fuel } : {}),
            ...(input.year !== undefined ? { year: input.year } : {}),
            ...(input.plateNumber !== undefined ? { plateNumber: input.plateNumber } : {}),
            ...(input.isDefault ? { isDefault: true } : {}),
          },
        });
        return toVehicle(row);
      });
    } catch (e) {
      if (isPlateClash(e))
        throw new ConflictException('You already have a vehicle with this plate');
      throw e;
    }
  }

  /** Soft delete (past jobs keep pointing at it). If it was the default, the oldest remaining one takes over. */
  async remove(customerId: string, id: string): Promise<{ id: string }> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.vehicle.findFirst({ where: { id, customerId, deletedAt: null } });
      if (!existing) throw new NotFoundException('Vehicle not found');
      await tx.vehicle.update({ where: { id }, data: { deletedAt: new Date(), isDefault: false } });
      if (existing.isDefault) {
        const next = await tx.vehicle.findFirst({
          where: { customerId, deletedAt: null },
          orderBy: { createdAt: 'asc' },
        });
        if (next) await tx.vehicle.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    });
    return { id };
  }
}
