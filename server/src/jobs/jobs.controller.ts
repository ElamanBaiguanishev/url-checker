import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import type { CreateJobResponse, JobDetails, JobSummary } from '@url-checker/shared';

import { CreateJobDto } from './dto/create-job.dto';
import { JobsService } from './jobs.service';

@Controller('api/jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  /** 202: the job is accepted and runs in the background, it is not done yet. */
  @Post()
  @HttpCode(202)
  create(@Body() dto: CreateJobDto): CreateJobResponse {
    const job = this.jobs.create(dto.urls);
    return { jobId: job.id, job };
  }

  /** Short summary per the task wording — no `results` array here. */
  @Get()
  findAll(): JobSummary[] {
    return this.jobs.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): JobDetails {
    return this.jobs.findOne(id);
  }

  @Delete(':id')
  cancel(@Param('id') id: string): JobDetails {
    return this.jobs.cancel(id);
  }
}
