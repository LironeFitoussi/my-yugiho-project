import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/env.js';
import { ImageMirrorService, IMAGE_FETCH } from './image-mirror.service.js';
import { ImageStore } from './image-store.js';
import { ImagesController } from './images.controller.js';
import { LocalDiskImageStore } from './local-disk-image-store.js';

@Module({
  controllers: [ImagesController],
  providers: [
    ImageMirrorService,
    {
      provide: ImageStore,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new LocalDiskImageStore(config.IMAGE_DIR),
    },
    { provide: IMAGE_FETCH, useValue: globalThis.fetch.bind(globalThis) },
  ],
})
export class ImagesModule {}
