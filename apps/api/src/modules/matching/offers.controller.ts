import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import type { Job, JobOffer } from '@garage/shared-types';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { MatchingService } from './matching.service.js';

/** Job offers for a mechanic. KYC-approved mechanics are the only ones ever offered a job. */
@Roles('mechanic')
@Controller('mechanic/offers')
export class OffersController {
  constructor(private readonly matching: MatchingService) {}

  @Get('current')
  current(@CurrentUser() p: AuthPrincipal): Promise<JobOffer | null> {
    return this.matching.currentOffer(p.sub);
  }

  @Post(':id/accept')
  @HttpCode(200)
  accept(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<Job> {
    return this.matching.accept(p.sub, id);
  }

  @Post(':id/reject')
  @HttpCode(204)
  async reject(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.matching.reject(p.sub, id);
  }
}
