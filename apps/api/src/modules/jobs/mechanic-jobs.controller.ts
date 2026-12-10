import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import type { Job, PresignedUpload, Quote } from '@garage/shared-types';
import {
  type DiagnosisInput,
  type EscalateInput,
  escalateSchema,
  type QuoteSendInput,
  quoteSendSchema,
  diagnosisSchema,
  type JobStartInput,
  jobStartSchema,
  type MechanicJobUploadInput,
  mechanicJobUploadSchema,
} from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { MechanicJobsService } from './mechanic-jobs.service.js';
import { QuotesService } from './quotes.service.js';

const uuid = new ParseUUIDPipe({ version: '7' });

@Roles('mechanic')
@Controller('mechanic/jobs')
export class MechanicJobsController {
  constructor(
    private readonly jobs: MechanicJobsService,
    private readonly quotes: QuotesService,
  ) {}

  /** The current job, or an empty body when there is none. */
  @Get('active')
  active(@CurrentUser() p: AuthPrincipal): Promise<Job | null> {
    return this.jobs.current(p.sub);
  }

  @Get(':id')
  get(@CurrentUser() p: AuthPrincipal, @Param('id', uuid) id: string): Promise<Job> {
    return this.jobs.get(p.sub, id);
  }

  @Post(':id/arrived')
  @HttpCode(200)
  arrived(@CurrentUser() p: AuthPrincipal, @Param('id', uuid) id: string): Promise<Job> {
    return this.jobs.arrived(p.sub, id);
  }

  @Post(':id/start')
  @HttpCode(200)
  start(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(jobStartSchema)) body: JobStartInput,
  ): Promise<Job> {
    return this.jobs.start(p.sub, id, body.code);
  }

  @Post(':id/uploads')
  @HttpCode(200)
  upload(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(mechanicJobUploadSchema)) body: MechanicJobUploadInput,
  ): Promise<PresignedUpload> {
    return this.jobs.createUpload(p.sub, id, body);
  }

  @Put(':id/diagnosis')
  diagnosis(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(diagnosisSchema)) body: DiagnosisInput,
  ): Promise<Job> {
    return this.jobs.saveDiagnosis(p.sub, id, body);
  }

  /** Send a revised quote (v2+) → quote_pending. Visit fee comes from the booking's price. */
  @Post(':id/quotes')
  sendQuote(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(quoteSendSchema)) body: QuoteSendInput,
  ): Promise<Quote> {
    return this.quotes.send(p.sub, id, body);
  }

  @Get(':id/quotes/latest')
  latestQuote(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
  ): Promise<Quote | null> {
    return this.quotes.latest(p.sub, id);
  }

  /** After a rejected quote: close the job charging the visit fee only. */
  @Post(':id/close-visit-fee')
  @HttpCode(204)
  async closeVisitFee(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
  ): Promise<void> {
    await this.quotes.closeWithVisitFee(p.sub, id);
  }

  /** Needs a tow: this job → escalated and a child towing job starts searching. */
  @Post(':id/escalate')
  @HttpCode(200)
  async escalate(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', uuid) id: string,
    @Body(new ZodPipe(escalateSchema)) body: EscalateInput,
  ): Promise<{ childJobId: string }> {
    return { childJobId: await this.quotes.escalate({ type: 'mechanic', id: p.sub }, id, body) };
  }
}
