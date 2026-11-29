import { Module } from '@nestjs/common';
import { CatalogRepository } from './catalog.repository.js';
import { InMemoryCatalogRepository } from './in-memory-catalog.repository.js';

@Module({
  providers: [{ provide: CatalogRepository, useClass: InMemoryCatalogRepository }],
  exports: [CatalogRepository],
})
export class CatalogModule {}
