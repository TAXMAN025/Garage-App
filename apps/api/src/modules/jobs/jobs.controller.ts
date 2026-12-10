import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import type { Job, PresignedUpload, Quote } from '@garage/shared-types';
import {
  type JobCancelInput,
  jobCancelSchema,
  type JobCreateInput,
  jobCreateSchema,
  type JobMediaUploadInput,
  jobMediaUploadSchema,
  type QuoteApproveInput,
  quoteApproveSchema,
  type QuoteRejectInput,
  quoteRejectSchema,
} from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { JobsService } from './jobs.service.js';
import { QuotesService } from './quotes.service.js';

@Roles('customer')
@Controller('customer/jobs')
export class CustomerJobsController {
  constructor(
    private readonly jobs: JobsService,
    private readonly quotes: QuotesService,
  ) {}

  @Post('uploads')
  @HttpCode(200)
  upload(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(jobMediaUploadSchema)) body: JobMediaUploadInput,
  ): Promise<PresignedUpload> {
    return this.jobs.createMediaUpload(p.sub, body);
  }

  @Post()
  create(
    @CurrentUser() p: AuthPrincipal,
    @Body(new ZodPipe(jobCreateSchema)) body: JobCreateInput,
  ): Promise<Job> {
    return this.jobs.create(p.sub, body);
  }

  @Get()
  history(@CurrentUser() p: AuthPrincipal): Promise<Job[]> {
    return this.jobs.history(p.sub);
  }

  @Get('active')
  current(@CurrentUser() p: AuthPrincipal): Promise<Job | null> {
    return this.jobs.current(p.sub);
  }

  @Get(':id')
  get(@CurrentUser() p: AuthPrincipal, @Param('id', new ParseUUIDPipe()) id: string): Promise<Job> {
    return this.jobs.get(p.sub, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodPipe(jobCancelSchema)) body: JobCancelInput,
  ): Promise<Job> {
    return this.jobs.cancel(p.sub, id, body.reason);
  }

  /** Latest revised quote, or an empty body when none was sent. */
  @Get(':id/quotes/latest')
  latestQuote(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ): Promise<Quote | null> {
    return this.quotes.latest(p.sub, id);
  }

  @Post(':id/quotes/latest/approve')
  @HttpCode(200)
  approve(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body(new ZodPipe(quoteApproveSchema)) body: QuoteApproveInput,
  ): Promise<Quote> {
    return this.quotes.approve(p.sub, id, body.quoteId);
  }

  @Post(':id/quotes/latest/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body(new ZodPipe(quoteRejectSchema)) body: QuoteRejectInput,
  ): Promise<Quote> {
    return this.quotes.reject(p.sub, id, body.reason, body.quoteId);
  }
}
