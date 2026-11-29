import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Profile, UpdatePreferencesBody } from '@ygo/shared';
import type { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.guard.js';
import { CurrentUser } from '../auth/current-user.js';
import { openApiSchema, ZodValidationPipe } from '../common/zod.js';
import { ProfileService } from './profile.service.js';

// See collection.controller.ts for why parameter types use local aliases.
type UpdatePreferencesInput = z.infer<typeof UpdatePreferencesBody>;

@ApiTags('profile')
@ApiBearerAuth()
@Controller('me')
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get()
  @ApiOkResponse({ schema: openApiSchema(Profile) })
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.get(user.id);
  }

  @Patch('preferences')
  @ApiBody({ schema: openApiSchema(UpdatePreferencesBody) })
  @ApiOkResponse({ schema: openApiSchema(Profile) })
  updatePreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(UpdatePreferencesBody)) body: UpdatePreferencesInput,
  ) {
    return this.profiles.update(user.id, body);
  }
}
