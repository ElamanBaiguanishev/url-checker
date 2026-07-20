import { Module } from '@nestjs/common';

import { JobRunnerService } from './job-runner.service';
import { JobsController } from './jobs.controller';
import { JobsRepository } from './jobs.repository';
import { JobsService } from './jobs.service';
import { UrlCheckerService } from './url-checker.service';

@Module({
  controllers: [JobsController],
  providers: [JobsService, JobsRepository, JobRunnerService, UrlCheckerService],
})
export class JobsModule {}
