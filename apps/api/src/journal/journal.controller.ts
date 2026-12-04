import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  CreateOpeningBody,
  CreatePurchaseBody,
  OpeningDetail,
  OpeningsQuery,
  OpeningSummary,
  Purchase,
} from '@ygo/shared';
import type { Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.js';
import { openApiSchema, ZodValidationPipe } from '../common/zod.js';
import { JournalService } from './journal.service.js';

// Type-only aliases: see collection.controller.ts.
type CreatePurchaseInput = z.infer<typeof CreatePurchaseBody>;
type CreateOpeningInput = z.infer<typeof CreateOpeningBody>;
type OpeningsQueryParams = z.infer<typeof OpeningsQuery>;

@ApiTags('journal')
@ApiBearerAuth()
@Controller('me')
export class JournalController {
  constructor(private readonly journal: JournalService) {}

  @Get('purchases')
  @ApiOkResponse({ schema: openApiSchema(z.array(Purchase)) })
  purchases(@CurrentUser() user: AuthenticatedUser) {
    return this.journal.purchases(user.id);
  }

  @Post('purchases')
  @ApiBody({ schema: openApiSchema(CreatePurchaseBody) })
  @ApiCreatedResponse({ schema: openApiSchema(Purchase) })
  createPurchase(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(CreatePurchaseBody)) body: CreatePurchaseInput,
  ) {
    return this.journal.createPurchase(user.id, body);
  }

  @Get('openings')
  @ApiQuery({ name: 'setId', required: false })
  @ApiOkResponse({ schema: openApiSchema(z.array(OpeningSummary)) })
  openings(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(OpeningsQuery)) query: OpeningsQueryParams,
  ) {
    return this.journal.openings(user.id, query.setId);
  }

  @Get('openings/:openingId')
  @ApiOkResponse({ schema: openApiSchema(OpeningDetail) })
  @ApiNotFoundResponse()
  opening(@CurrentUser() user: AuthenticatedUser, @Param('openingId') openingId: string) {
    return this.journal.opening(user.id, openingId);
  }

  /** 201 when recorded now, 200 when this idempotency key was already recorded. */
  @Post('openings')
  @ApiBody({ schema: openApiSchema(CreateOpeningBody) })
  @ApiCreatedResponse({ schema: openApiSchema(OpeningDetail) })
  @ApiConflictResponse({ description: 'Every pack of the purchase is already recorded' })
  async createOpening(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(CreateOpeningBody)) body: CreateOpeningInput,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { opening, created } = await this.journal.createOpening(user.id, body);
    res.status(created ? 201 : 200);
    return opening;
  }

  @Delete('openings/:openingId')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: 'Copies from the opening were already removed' })
  async deleteOpening(
    @CurrentUser() user: AuthenticatedUser,
    @Param('openingId') openingId: string,
  ) {
    await this.journal.deleteOpening(user.id, openingId);
  }
}
