import { Module } from '@nestjs/common';
import { CatalogRepository } from './catalog.repository.js';
import { PrismaCatalogRepository } from './prisma-catalog.repository.js';

@Module({
  providers: [{ provide: CatalogRepository, useClass: PrismaCatalogRepository }],
  exports: [CatalogRepository],
})
export class CatalogModule {}
