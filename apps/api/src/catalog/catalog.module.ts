import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { CatalogRepository } from './catalog.repository.js';
import { CATALOG_SOURCE, CatalogJobs } from './import/catalog-jobs.js';
import { YgoprodeckClient } from './import/ygoprodeck.client.js';
import { PrismaCatalogRepository } from './prisma-catalog.repository.js';

@Module({
  controllers: [CatalogController],
  providers: [
    { provide: CatalogRepository, useClass: PrismaCatalogRepository },
    { provide: CATALOG_SOURCE, useFactory: () => new YgoprodeckClient() },
    CatalogJobs,
  ],
  exports: [CatalogRepository, CATALOG_SOURCE],
})
export class CatalogModule {}
