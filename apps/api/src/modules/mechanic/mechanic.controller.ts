import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import type { Equipment, MechanicProfile, PresignedUpload, Skill } from '@garage/shared-types';
import {
  type KycSubmitInput,
  kycSubmitSchema,
  type KycUploadRequest,
  kycUploadRequestSchema,
} from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { KycService } from './kyc.service.js';

/** Skills and equipment to choose from (KYC, profile edit, admin service editor). */
@Roles('customer', 'mechanic', 'admin')
@Controller('catalogue')
export class CatalogueController {
  constructor(private readonly kyc: KycService) {}

  @Get('options')
  options(): Promise<{ skills: Skill[]; equipment: Equipment[] }> {
    return this.kyc.catalogueOptions();
  }
}

/** Mechanic onboarding. Open to mechanics in any KYC state (unapproved ones only see onboarding). */
@Roles('mechanic')
@Controller('mechanic')
export class MechanicController {
  constructor(private readonly kyc: KycService) {}

  @Get('profile')
  profile(@CurrentUser() p: AuthPrincipal): Promise<MechanicProfile> {
    return this.kyc.profile(p.sub);
  }

  @Post('kyc/uploads')
  @HttpCode(200)
  upload(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(kycUploadRequestSchema)) body: KycUploadRequest,
  ): Promise<PresignedUpload> {
    return this.kyc.createUpload(p.sub, body);
  }

  /** Undo the sign-up before submitting KYC; the number can then sign up again in any role. */
  @Delete('signup')
  @HttpCode(204)
  cancelSignup(@CurrentUser() p: AuthPrincipal): Promise<void> {
    return this.kyc.cancelSignup(p.sub);
  }

  @Post('kyc')
  @HttpCode(200)
  submit(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(kycSubmitSchema)) body: KycSubmitInput,
  ): Promise<MechanicProfile> {
    return this.kyc.submit(p.sub, body);
  }

  @Get('documents/:id/url')
  documentUrl(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ): Promise<{ url: string }> {
    return this.kyc.documentUrl(p.sub, id);
  }
}
