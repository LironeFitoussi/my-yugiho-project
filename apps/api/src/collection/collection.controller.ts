import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  CardDetail,
  listOf,
  Rarity,
  SetCardEntry,
  SetCardsQuery,
  SetDetail,
  TrackedSetSummary,
} from '@ygo/shared';
// Type-only alias: the schema and its type share a name, and the decorator metadata
// emitted for a parameter must not point at the Zod schema object.
import type { SetCardsQuery as SetCardsQueryParams } from '@ygo/shared';
import { CurrentUser, MockAuthGuard, type AuthenticatedUser } from '../common/auth.js';
import { openApiSchema, ZodValidationPipe } from '../common/zod.js';
import { CollectionService } from './collection.service.js';

@ApiTags('collection')
@UseGuards(MockAuthGuard)
@Controller()
export class CollectionController {
  constructor(private readonly service: CollectionService) {}

  @Get('me/tracked-sets')
  @ApiOkResponse({ schema: openApiSchema(listOf(TrackedSetSummary)) })
  trackedSets(@CurrentUser() user: AuthenticatedUser) {
    return this.service.trackedSets(user.id);
  }

  @Get('sets/:setId')
  @ApiOkResponse({ schema: openApiSchema(SetDetail) })
  @ApiNotFoundResponse()
  setDetail(@CurrentUser() user: AuthenticatedUser, @Param('setId') setId: string) {
    return this.service.setDetail(user.id, setId);
  }

  @Get('sets/:setId/cards')
  @ApiQuery({ name: 'ownership', required: false, enum: ['all', 'owned', 'missing'] })
  @ApiQuery({ name: 'rarity', required: false, enum: Rarity.options })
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
