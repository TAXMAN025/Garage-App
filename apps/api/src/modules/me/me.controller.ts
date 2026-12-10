import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { Me, OtpSendResult } from '@garage/shared-types';
import {
  type PhoneOtpVerifyInput,
  phoneOtpSendSchema,
  phoneOtpVerifySchema,
  type UpdateMeInput,
  updateMeSchema,
} from '@garage/validation';
import type { Request } from 'express';
import { clientIp } from '../../common/request.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuthService, toMe } from '../auth/auth.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { OtpService } from '../auth/otp.service.js';

/** The signed-in app user (customer or mechanic). Used to restore the session and for profile setup. */
@Roles('customer', 'mechanic')
@Controller('me')
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly otp: OtpService,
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

  /** Add or change the phone (email signups need one before booking / KYC): step 1, send a code. */
  @Post('phone/otp')
  @HttpCode(200)
  async sendPhoneOtp(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(phoneOtpSendSchema)) body: { phone: string },
    @Req() req: Request,
  ): Promise<OtpSendResult> {
    await this.assertPhoneFree(body.phone, p.sub);
    if (p.typ !== 'user') throw new NotFoundException();
    return this.otp.send('phone', body.phone, p.role, clientIp(req));
  }

  /** Step 2: verify the code; the phone becomes the account's verified phone. */
  @Post('phone/verify')
  @HttpCode(200)
  async verifyPhone(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(phoneOtpVerifySchema)) body: PhoneOtpVerifyInput,
  ): Promise<Me> {
    if (p.typ !== 'user') throw new NotFoundException();
    await this.otp.verify('phone', body.phone, p.role, body.code);
    await this.assertPhoneFree(body.phone, p.sub);
    const user = await this.prisma.user.update({
      where: { id: p.sub },
      data: { phone: body.phone, phoneVerifiedAt: new Date() },
    });
    return toMe(user, await this.auth.kycStatusOf(user));
  }

  private async assertPhoneFree(phone: string, userId: string): Promise<void> {
    const owner = await this.prisma.user.findUnique({ where: { phone }, select: { id: true } });
    if (owner && owner.id !== userId)
      throw new ConflictException('This number is already linked to another account');
  }
}
