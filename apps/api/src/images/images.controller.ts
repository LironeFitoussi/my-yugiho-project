import {
  BadGatewayException,
  BadRequestException,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  StreamableFile,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/auth.guard.js';
import type { StoredImage } from './image-store.js';
import { ImageMirrorService, ImageNotFound, ImageSourceError } from './image-mirror.service.js';

const CARD_FILE = /^(\d{1,10})\.jpg$/;
const SET_FILE = /^([a-z0-9-]{1,120})\.jpg$/;

/**
 * Card and set images, mirrored from the catalog source. Public because images are catalog
 * data (no user data) and <img> tags cannot send a bearer token.
 */
@ApiExcludeController()
@Public()
@Controller('images')
export class ImagesController {
  constructor(private readonly images: ImageMirrorService) {}

  @Get('cards/:size/:file')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  async card(@Param('size') size: string, @Param('file') file: string) {
    const passcode = CARD_FILE.exec(file)?.[1];
    if ((size !== 'small' && size !== 'full') || !passcode) {
      throw new BadRequestException('Unknown image');
    }
    return this.serve(() => this.images.cardImage(size, passcode.padStart(8, '0')));
  }

  @Get('sets/:file')
  @Header('Cache-Control', 'public, max-age=604800')
  async set(@Param('file') file: string) {
    const setId = SET_FILE.exec(file)?.[1];
    if (!setId) throw new BadRequestException('Unknown image');
    return this.serve(() => this.images.setImage(setId));
  }

  private async serve(load: () => Promise<StoredImage>): Promise<StreamableFile> {
    try {
      const image = await load();
      return new StreamableFile(image.data, { type: image.contentType });
    } catch (err) {
      if (err instanceof ImageNotFound) throw new NotFoundException('Image not found');
      if (err instanceof ImageSourceError) throw new BadGatewayException('Image unavailable');
      throw err;
    }
  }
}
