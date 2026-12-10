import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { SavedAddress } from '@garage/shared-types';
import type { AddressCreateInput, AddressUpdateInput } from '@garage/validation';
import {
  type AddressRow,
  insertAddress,
  listAddresses,
  updateAddress,
} from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';

export const MAX_ADDRESSES = 20;

const toDto = (a: AddressRow): SavedAddress => ({
  id: a.id,
  label: a.label,
  addressLine: a.addressLine,
  location: { lat: a.location.lat, lng: a.location.lng },
});

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(customerId: string): Promise<SavedAddress[]> {
    return (await listAddresses(this.prisma, customerId)).map(toDto);
  }

  async create(customerId: string, input: AddressCreateInput): Promise<SavedAddress> {
    const count = await this.prisma.savedAddress.count({ where: { customerId, deletedAt: null } });
    if (count >= MAX_ADDRESSES)
      throw new BadRequestException(`You can save up to ${MAX_ADDRESSES} addresses`);
    return toDto(await insertAddress(this.prisma, customerId, input));
  }

  async update(customerId: string, id: string, input: AddressUpdateInput): Promise<SavedAddress> {
    const row = await updateAddress(this.prisma, customerId, id, input);
    if (!row) throw new NotFoundException('Address not found');
    return toDto(row);
  }

  async remove(customerId: string, id: string): Promise<{ id: string }> {
    const { count } = await this.prisma.savedAddress.updateMany({
      where: { id, customerId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Address not found');
    return { id };
  }
}
