import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import type { Job, PresignedUpload } from '@garage/shared-types';
import {
  type DiagnosisInput,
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

const uuid = new ParseUUIDPipe({ version: '7' });

@Roles('mechanic')
@Controller('mechanic/jobs')
export class MechanicJobsController {
  constructor(private readonly jobs: MechanicJobsService) {}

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
}
