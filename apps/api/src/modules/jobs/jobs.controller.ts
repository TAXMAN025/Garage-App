import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import type { Job, PresignedUpload } from '@garage/shared-types';
import {
  type JobCancelInput,
  jobCancelSchema,
  type JobCreateInput,
  jobCreateSchema,
  type JobMediaUploadInput,
  jobMediaUploadSchema,
} from '@garage/validation';
import { ZodPipe } from '../../common/zod.pipe.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { JobsService } from './jobs.service.js';

@Roles('customer')
@Controller('customer/jobs')
export class CustomerJobsController {
  constructor(private readonly jobs: JobsService) {}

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
}
