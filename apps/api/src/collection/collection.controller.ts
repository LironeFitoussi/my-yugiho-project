import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  CardDetail,
  listOf,
  SetCardEntry,
  SetCardsQuery,
  SetDetail,
  SetLotQuantityBody,
  SetLotQuantityResponse,
  TrackedSetSummary,
  TrackSetBody,
} from '@ygo/shared';
import type { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.js';
import { openApiSchema, ZodValidationPipe } from '../common/zod.js';
import { CollectionService } from './collection.service.js';

// Local aliases for parameter types. Each Zod schema shares its name with its inferred type,
// and SWC would otherwise drop the value import or emit the schema as decorator metadata.
type SetCardsQueryParams = z.infer<typeof SetCardsQuery>;
type SetLotQuantityInput = z.infer<typeof SetLotQuantityBody>;
type TrackSetInput = z.infer<typeof TrackSetBody>;

@ApiTags('collection')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@Controller()
export class CollectionController {
  constructor(private readonly service: CollectionService) {}

  @Get('me/tracked-sets')
  @ApiOkResponse({ schema: openApiSchema(listOf(TrackedSetSummary)) })
  trackedSets(@CurrentUser() user: AuthenticatedUser) {
    return this.service.trackedSets(user.id);
  }

  @Post('me/tracked-sets')
  @HttpCode(200)
  @ApiBody({ schema: openApiSchema(TrackSetBody) })
  @ApiOkResponse({ schema: openApiSchema(SetDetail) })
  @ApiNotFoundResponse()
  trackSet(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(TrackSetBody)) body: TrackSetInput,
  ) {
    return this.service.trackSet(user.id, body.setId);
  }

  @Delete('me/tracked-sets/:setId')
  @HttpCode(204)
  @ApiNoContentResponse()
  async untrackSet(@CurrentUser() user: AuthenticatedUser, @Param('setId') setId: string) {
    await this.service.untrackSet(user.id, setId);
  }

  @Put('me/inventory/lots')
  @ApiBody({ schema: openApiSchema(SetLotQuantityBody) })
  @ApiOkResponse({ schema: openApiSchema(SetLotQuantityResponse) })
  @ApiNotFoundResponse()
  async setLotQuantity(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(SetLotQuantityBody)) body: SetLotQuantityInput,
  ) {
    return { lot: await this.service.setLotQuantity(user.id, body) };
  }

  @Get('sets/:setId')
  @ApiOkResponse({ schema: openApiSchema(SetDetail) })
  @ApiNotFoundResponse()
  setDetail(@CurrentUser() user: AuthenticatedUser, @Param('setId') setId: string) {
    return this.service.setDetail(user.id, setId);
  }

  @Get('sets/:setId/cards')
  @ApiQuery({ name: 'ownership', required: false, enum: ['all', 'owned', 'missing'] })
  @ApiQuery({ name: 'rarity', required: false, description: 'Rarity slug, e.g. ultra_rare' })
  @ApiQuery({ name: 'q', required: false, description: 'Name or set code contains' })
  @ApiQuery({ name: 'sort', required: false, enum: ['code', 'name'] })
  @ApiOkResponse({ schema: openApiSchema(listOf(SetCardEntry)) })
  @ApiNotFoundResponse()
  setCards(
    @CurrentUser() user: AuthenticatedUser,
    @Param('setId') setId: string,
    @Query(new ZodValidationPipe(SetCardsQuery)) query: SetCardsQueryParams,
  ) {
    return this.service.setCards(user.id, setId, query);
  }

  @Get('printings/:printingId')
  @ApiOkResponse({ schema: openApiSchema(CardDetail) })
  @ApiNotFoundResponse()
  cardDetail(@CurrentUser() user: AuthenticatedUser, @Param('printingId') printingId: string) {
    return this.service.cardDetail(user.id, printingId);
  }
}
