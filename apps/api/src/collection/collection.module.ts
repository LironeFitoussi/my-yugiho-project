import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { CollectionController } from './collection.controller.js';
import { CollectionRepository } from './collection.repository.js';
import { CollectionService } from './collection.service.js';
import { InMemoryCollectionRepository } from './in-memory-collection.repository.js';

@Module({
  imports: [CatalogModule],
  controllers: [CollectionController],
  providers: [
    CollectionService,
    { provide: CollectionRepository, useClass: InMemoryCollectionRepository },
  ],
})
export class CollectionModule {}
