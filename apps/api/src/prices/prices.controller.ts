import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PriceHistory } from '@ygo/shared';
import { openApiSchema } from '../common/zod.js';
import { PricesService } from './prices.service.js';

@ApiTags('prices')
@ApiBearerAuth()
@Controller()
export class PricesController {
  constructor(private readonly prices: PricesService) {}

  @Get('printings/:printingId/prices')
  @ApiOkResponse({ schema: openApiSchema(PriceHistory) })
  @ApiNotFoundResponse()
  history(@Param('printingId') printingId: string) {
    return this.prices.history(printingId);
  }
}
