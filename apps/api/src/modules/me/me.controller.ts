import { Body, Controller, Get, NotFoundException, Patch } from '@nestjs/common';
import type { Me } from '@garage/shared-types';
import { type UpdateMeInput, updateMeSchema } from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuthService, toMe } from '../auth/auth.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';

/** The signed-in app user (customer or mechanic). Used to restore the session and for profile setup. */
@Roles('customer', 'mechanic')
@Controller('me')
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  @Get()
  async get(@CurrentUser() p: AuthPrincipal): Promise<Me> {
    const user = await this.prisma.user.findUnique({ where: { id: p.sub } });
    if (!user) throw new NotFoundException('Account not found');
    return toMe(user, await this.auth.kycStatusOf(user));
  }

  @Patch()
  async update(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(updateMeSchema)) body: UpdateMeInput,
  ): Promise<Me> {
    const user = await this.prisma.user.update({ where: { id: p.sub }, data: { name: body.name } });
    return toMe(user, await this.auth.kycStatusOf(user));
  }
}
