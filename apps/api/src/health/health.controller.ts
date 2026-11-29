import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { HealthResponse } from '@ygo/shared';
import { openApiSchema } from '../common/zod.js';

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOkResponse({ schema: openApiSchema(HealthResponse) })
  health(): HealthResponse {
    return { status: 'ok', dataSource: 'mock' };
  }
}
