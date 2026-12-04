import { Controller, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JobInfo } from '@ygo/shared';
import type { AuthenticatedUser } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.js';
import { openApiSchema } from '../common/zod.js';
import { toJobInfo } from '../jobs/jobs.controller.js';
import { CatalogJobs } from './import/catalog-jobs.js';

@ApiTags('catalog')
@ApiBearerAuth()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly jobs: CatalogJobs) {}

  /** Re-imports one set from the source in the background. Follow it with GET /jobs/:id. */
  @Post('sets/:setId/refresh')
  @HttpCode(202)
  @ApiOkResponse({ schema: openApiSchema(JobInfo) })
  @ApiNotFoundResponse()
  @ApiBadRequestResponse()
  async refreshSet(@CurrentUser() user: AuthenticatedUser, @Param('setId') setId: string) {
    return toJobInfo(await this.jobs.refreshSet(user.id, setId));
  }
}
